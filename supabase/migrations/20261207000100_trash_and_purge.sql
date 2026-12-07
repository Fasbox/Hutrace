begin;

create function public.restore_trashed(kind text, item_key uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  owner_key uuid := auth.uid();
  changed integer;
begin
  if not public.is_authorized_owner() then raise exception 'Not authorized' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(owner_key::text, 2));
  if kind = 'client' then
    update public.clients set deleted_at = null where id = item_key and user_id = owner_key and deleted_at is not null;
  elsif kind = 'project' then
    if exists (select 1 from public.projects p join public.clients c on c.id = p.client_id and c.user_id = p.user_id
      where p.id = item_key and p.user_id = owner_key and c.deleted_at is not null) then
      raise exception 'Restore the client first' using errcode = '23514';
    end if;
    update public.projects set deleted_at = null where id = item_key and user_id = owner_key and deleted_at is not null;
  elsif kind = 'task' then
    if exists (select 1 from public.tasks t where t.id = item_key and t.user_id = owner_key and (
      exists (select 1 from public.projects p where p.id = t.project_id and p.user_id = owner_key and p.deleted_at is not null)
      or exists (select 1 from public.tasks q where q.id = t.parent_id and q.user_id = owner_key and q.deleted_at is not null)
    )) then raise exception 'Restore the parent first' using errcode = '23514'; end if;
    update public.tasks set deleted_at = null where id = item_key and user_id = owner_key and deleted_at is not null;
  elsif kind = 'resource' then
    if exists (select 1 from public.resources r join public.projects p on p.id = r.project_id and p.user_id = r.user_id
      where r.id = item_key and r.user_id = owner_key and p.deleted_at is not null) then
      raise exception 'Restore the parent first' using errcode = '23514';
    end if;
    update public.resources set deleted_at = null where id = item_key and user_id = owner_key and deleted_at is not null;
  elsif kind = 'event' then
    if exists (select 1 from public.events e join public.projects p on p.id = e.project_id and p.user_id = e.user_id
      where e.id = item_key and e.user_id = owner_key and p.deleted_at is not null) then
      raise exception 'Restore the parent first' using errcode = '23514';
    end if;
    update public.events set deleted_at = null where id = item_key and user_id = owner_key and deleted_at is not null;
  elsif kind = 'time' then
    if exists (select 1 from public.time_entries t join public.projects p on p.id = t.project_id and p.user_id = t.user_id
      where t.id = item_key and t.user_id = owner_key and p.deleted_at is not null) then
      raise exception 'Restore the parent first' using errcode = '23514';
    end if;
    if exists (select 1 from public.time_entries t join public.tasks k on k.id = t.task_id and k.user_id = t.user_id
      where t.id = item_key and t.user_id = owner_key and k.deleted_at is not null) then
      raise exception 'Restore the parent first' using errcode = '23514';
    end if;
    update public.time_entries set deleted_at = null where id = item_key and user_id = owner_key and deleted_at is not null and ended_at is not null;
  elsif kind = 'finance' then
    if exists (select 1 from public.finance_entries f join public.projects p on p.id = f.project_id and p.user_id = f.user_id
      where f.id = item_key and f.user_id = owner_key and p.deleted_at is not null) then
      raise exception 'Restore the parent first' using errcode = '23514';
    end if;
    update public.finance_entries set deleted_at = null where id = item_key and user_id = owner_key and deleted_at is not null;
  elsif kind = 'journal' then
    if exists (select 1 from public.journal_entries j join public.projects p on p.id = j.project_id and p.user_id = j.user_id
      where j.id = item_key and j.user_id = owner_key and p.deleted_at is not null) then
      raise exception 'Restore the parent first' using errcode = '23514';
    end if;
    update public.journal_entries set deleted_at = null where id = item_key and user_id = owner_key and deleted_at is not null and not is_system;
  else
    raise exception 'Unknown kind' using errcode = '22023';
  end if;
  get diagnostics changed = row_count;
  if changed = 0 then raise exception 'Item unavailable' using errcode = '23503'; end if;
end;
$$;

create function public.purge_trashed(kind text, item_key uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  owner_key uuid := auth.uid();
  node uuid;
  changed integer;
begin
  if not public.is_authorized_owner() then raise exception 'Not authorized' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(owner_key::text, 2));
  if kind = 'task' then
    if not exists (select 1 from public.tasks where id = item_key and user_id = owner_key and deleted_at is not null) then
      raise exception 'Item unavailable' using errcode = '23503';
    end if;
    if exists (
      with recursive branch(id) as (
        select item_key union select t.id from public.tasks t join branch b on t.parent_id = b.id where t.user_id = owner_key
      ) select 1 from public.tasks t join branch b on b.id = t.id where t.deleted_at is null
    ) then raise exception 'Trash the whole branch first' using errcode = '23514'; end if;
    for node in
      with recursive branch(id, depth) as (
        select item_key, 0 union all select t.id, b.depth + 1 from public.tasks t join branch b on t.parent_id = b.id where t.user_id = owner_key
      ) select id from branch order by depth desc
    loop
      delete from public.checklist_items where task_id = node and user_id = owner_key;
      delete from public.task_tags where task_id = node and user_id = owner_key;
      delete from public.task_attachments where task_id = node and user_id = owner_key;
      delete from public.task_documents where task_id = node and user_id = owner_key;
      update public.journal_entries set task_id = null where task_id = node and user_id = owner_key;
      update public.time_entries set task_id = null where task_id = node and user_id = owner_key;
      update public.journal_entries set converted_task_id = null where converted_task_id = node and user_id = owner_key;
      delete from public.tasks where id = node and user_id = owner_key;
    end loop;
  elsif kind = 'document' then
    if not exists (select 1 from public.documents where id = item_key and user_id = owner_key and deleted_at is not null) then
      raise exception 'Item unavailable' using errcode = '23503';
    end if;
    if exists (
      with recursive branch(id) as (
        select item_key union select d.id from public.documents d join branch b on d.parent_id = b.id where d.user_id = owner_key
      ) select 1 from public.documents d join branch b on b.id = d.id where d.deleted_at is null
    ) then raise exception 'Trash the whole branch first' using errcode = '23514'; end if;
    for node in
      with recursive branch(id, depth) as (
        select item_key, 0 union all select d.id, b.depth + 1 from public.documents d join branch b on d.parent_id = b.id where d.user_id = owner_key
      ) select id from branch order by depth desc
    loop
      delete from public.document_versions where document_id = node and user_id = owner_key;
      delete from public.document_tags where document_id = node and user_id = owner_key;
      delete from public.document_attachments where document_id = node and user_id = owner_key;
      delete from public.task_documents where document_id = node and user_id = owner_key;
      update public.journal_entries set document_id = null where document_id = node and user_id = owner_key;
      delete from public.documents where id = node and user_id = owner_key;
    end loop;
  elsif kind = 'project' then
    if not exists (select 1 from public.projects where id = item_key and user_id = owner_key and deleted_at is not null) then
      raise exception 'Item unavailable' using errcode = '23503';
    end if;
    if exists (select 1 from public.attachments where project_id = item_key and user_id = owner_key and upload_status in ('ready', 'uploading', 'orphaned')) then
      raise exception 'Delete the project files first' using errcode = '23503';
    end if;
    delete from public.time_entries where project_id = item_key and user_id = owner_key;
    delete from public.finance_entries where project_id = item_key and user_id = owner_key;
    delete from public.project_rates where project_id = item_key and user_id = owner_key;
    delete from public.journal_entries where project_id = item_key and user_id = owner_key;
    delete from public.resources where project_id = item_key and user_id = owner_key;
    delete from public.events where project_id = item_key and user_id = owner_key;
    delete from public.checklist_items where user_id = owner_key and task_id in (select id from public.tasks where project_id = item_key and user_id = owner_key);
    delete from public.task_tags where user_id = owner_key and task_id in (select id from public.tasks where project_id = item_key and user_id = owner_key);
    delete from public.task_attachments where user_id = owner_key and task_id in (select id from public.tasks where project_id = item_key and user_id = owner_key);
    delete from public.task_documents where user_id = owner_key and (
      task_id in (select id from public.tasks where project_id = item_key and user_id = owner_key)
      or document_id in (select id from public.documents where project_id = item_key and user_id = owner_key));
    delete from public.document_versions where user_id = owner_key and document_id in (select id from public.documents where project_id = item_key and user_id = owner_key);
    delete from public.document_tags where user_id = owner_key and document_id in (select id from public.documents where project_id = item_key and user_id = owner_key);
    delete from public.document_attachments where user_id = owner_key and document_id in (select id from public.documents where project_id = item_key and user_id = owner_key);
    loop
      delete from public.tasks t where t.project_id = item_key and t.user_id = owner_key
        and not exists (select 1 from public.tasks c where c.parent_id = t.id and c.user_id = owner_key);
      exit when not found;
    end loop;
    loop
      delete from public.documents d where d.project_id = item_key and d.user_id = owner_key
        and not exists (select 1 from public.documents c where c.parent_id = d.id and c.user_id = owner_key);
      exit when not found;
    end loop;
    delete from public.project_tags where project_id = item_key and user_id = owner_key;
    delete from public.project_attachments where project_id = item_key and user_id = owner_key;
    delete from public.attachments where project_id = item_key and user_id = owner_key and upload_status in ('reserved', 'failed', 'cancelled');
    delete from public.activity_logs where project_id = item_key and user_id = owner_key;
    delete from public.projects where id = item_key and user_id = owner_key;
  elsif kind = 'client' then
    delete from public.clients where id = item_key and user_id = owner_key and deleted_at is not null;
    get diagnostics changed = row_count;
    if changed = 0 then raise exception 'Item unavailable' using errcode = '23503'; end if;
  elsif kind = 'time' then
    delete from public.time_entries where id = item_key and user_id = owner_key and deleted_at is not null;
    get diagnostics changed = row_count;
    if changed = 0 then raise exception 'Item unavailable' using errcode = '23503'; end if;
  elsif kind = 'finance' then
    delete from public.finance_entries where id = item_key and user_id = owner_key and deleted_at is not null;
    get diagnostics changed = row_count;
    if changed = 0 then raise exception 'Item unavailable' using errcode = '23503'; end if;
  elsif kind = 'resource' then
    delete from public.resources where id = item_key and user_id = owner_key and deleted_at is not null;
    get diagnostics changed = row_count;
    if changed = 0 then raise exception 'Item unavailable' using errcode = '23503'; end if;
  elsif kind = 'event' then
    delete from public.events where id = item_key and user_id = owner_key and deleted_at is not null;
    get diagnostics changed = row_count;
    if changed = 0 then raise exception 'Item unavailable' using errcode = '23503'; end if;
  elsif kind = 'journal' then
    delete from public.journal_entries where id = item_key and user_id = owner_key and deleted_at is not null and not is_system;
    get diagnostics changed = row_count;
    if changed = 0 then raise exception 'Item unavailable' using errcode = '23503'; end if;
  else
    raise exception 'Unknown kind' using errcode = '22023';
  end if;
exception when foreign_key_violation then
  raise exception 'Item in use' using errcode = '23503';
end;
$$;

revoke all on function public.restore_trashed(text, uuid), public.purge_trashed(text, uuid) from public, anon;
grant execute on function public.restore_trashed(text, uuid), public.purge_trashed(text, uuid) to authenticated;

create function public.begin_file_purge(file_key uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  owner_key uuid := auth.uid();
  path text;
begin
  if not public.is_authorized_owner() then raise exception 'Not authorized' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(owner_key::text, 3));
  select storage_path into path from public.attachments
  where id = file_key and user_id = owner_key and deleted_at is not null and upload_status = 'ready' for update;
  if not found then raise exception 'Item unavailable' using errcode = '23503'; end if;
  delete from public.task_attachments where attachment_id = file_key and user_id = owner_key;
  delete from public.document_attachments where attachment_id = file_key and user_id = owner_key;
  update public.journal_entries set attachment_id = null where attachment_id = file_key and user_id = owner_key;
  update public.attachments set upload_status = 'orphaned', deleted_at = null, reservation_expires_at = null where id = file_key;
  return path;
end;
$$;

create function public.finish_file_purge(file_key uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  owner_key uuid := auth.uid();
  file public.attachments;
begin
  if not public.is_authorized_owner() then raise exception 'Not authorized' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(owner_key::text, 3));
  select * into file from public.attachments where id = file_key and user_id = owner_key and upload_status = 'orphaned' for update;
  if not found then raise exception 'Item unavailable' using errcode = '23503'; end if;
  if exists (select 1 from storage.objects o where o.bucket_id = file.bucket and o.name = file.storage_path) then
    raise exception 'Object still stored' using errcode = '55000';
  end if;
  delete from public.project_attachments where attachment_id = file_key and user_id = owner_key;
  delete from public.attachments where id = file_key and user_id = owner_key;
exception when foreign_key_violation then
  raise exception 'Item in use' using errcode = '23503';
end;
$$;

revoke all on function public.begin_file_purge(uuid), public.finish_file_purge(uuid) from public, anon;
grant execute on function public.begin_file_purge(uuid), public.finish_file_purge(uuid) to authenticated;

commit;
