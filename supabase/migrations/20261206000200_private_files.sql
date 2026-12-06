begin;

alter table public.attachments add column reservation_expires_at timestamptz;
create index attachments_reservation_idx on public.attachments (user_id, reservation_expires_at)
  where upload_status = 'reserved';

create table public.project_attachments (
  project_id uuid not null,
  attachment_id uuid not null,
  user_id uuid not null references auth.users(id) on delete restrict,
  primary key (project_id, attachment_id),
  foreign key (project_id, user_id) references public.projects(id, user_id) on delete restrict,
  foreign key (attachment_id, user_id) references public.attachments(id, user_id) on delete restrict
);
alter table public.project_attachments enable row level security;
revoke all on public.project_attachments from public, anon, authenticated;
grant select on public.project_attachments to authenticated;
create policy project_attachments_owner_select on public.project_attachments for select to authenticated
  using (user_id = (select auth.uid()) and (select public.is_authorized_owner()));
insert into public.project_attachments (project_id, attachment_id, user_id)
select project_id, id, user_id from public.attachments where project_id is not null;

create view public.project_file_collection with (security_invoker = true) as
  select project_id, attachment_id from public.project_attachments
  union
  select task.project_id, link.attachment_id
  from public.task_attachments link
  join public.tasks task on task.id = link.task_id and task.user_id = link.user_id
  where task.project_id is not null and task.deleted_at is null
  union
  select document.project_id, link.attachment_id
  from public.document_attachments link
  join public.documents document on document.id = link.document_id and document.user_id = link.user_id
  where document.project_id is not null and document.deleted_at is null;
revoke all on public.project_file_collection from public, anon, authenticated;
grant select on public.project_file_collection to authenticated;

revoke insert, update on public.attachments from authenticated;
grant update (display_name, virtual_folder, deleted_at) on public.attachments to authenticated;

create function private.attachment_usage(owner_key uuid)
returns bigint language sql stable set search_path = '' as $$
  select (
    coalesce((
      select sum(case when metadata ->> 'size' ~ '^[0-9]{1,14}$'
                      then (metadata ->> 'size')::bigint else 20971520 end)
      from storage.objects where bucket_id = 'private-files'
    ), 0) +
    coalesce((
      select sum(a.size_bytes) from public.attachments a
      where a.user_id = owner_key and a.upload_status = 'reserved' and a.reservation_expires_at > statement_timestamp()
        and not exists (select 1 from storage.objects o where o.bucket_id = a.bucket and o.name = a.storage_path)
    ), 0)
  )::bigint;
$$;

create function public.attachment_usage()
returns bigint language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_authorized_owner() then raise exception 'Not authorized' using errcode = '42501'; end if;
  return private.attachment_usage(auth.uid());
end;
$$;

create function public.reserve_attachment(
  file_name text, file_type text, file_size bigint, file_hash text default null,
  project_key uuid default null, folder_name text default null
)
returns public.attachments language plpgsql security definer set search_path = '' as $$
declare
  owner_key uuid := auth.uid();
  new_id uuid := gen_random_uuid();
  result public.attachments;
  extension text := lower(substring(file_name from '\.([a-zA-Z0-9]+)$'));
  expected_type text;
begin
  if not public.is_authorized_owner() then raise exception 'Not authorized' using errcode = '42501'; end if;
  expected_type := case extension
    when 'pdf' then 'application/pdf'
    when 'docx' then 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    when 'xlsx' then 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    when 'pptx' then 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
    when 'txt' then 'text/plain' when 'md' then 'text/markdown' when 'markdown' then 'text/markdown'
    when 'csv' then 'text/csv' when 'json' then 'application/json' when 'xml' then 'application/xml'
    when 'png' then 'image/png' when 'jpg' then 'image/jpeg' when 'jpeg' then 'image/jpeg'
    when 'webp' then 'image/webp' when 'gif' then 'image/gif' when 'zip' then 'application/zip'
  end;
  if expected_type is null or expected_type is distinct from file_type
    or file_size is null or file_size not between 1 and 20971520
    or char_length(file_name) not between 1 and 255 or file_name ~ '[[:cntrl:]/\\]'
    or char_length(folder_name) > 160 then
    raise exception 'Invalid file type or size' using errcode = '23514';
  end if;
  if project_key is not null and not exists (
    select 1 from public.projects where id = project_key and user_id = owner_key and archived_at is null and deleted_at is null
  ) then raise exception 'Project unavailable' using errcode = '23503'; end if;
  perform pg_advisory_xact_lock(hashtextextended(owner_key::text, 3));

  if file_hash is not null then
    select a.* into result from public.attachments a
    where a.user_id = owner_key and a.sha256 = file_hash and a.deleted_at is null
      and a.size_bytes = file_size and a.mime_type = file_type
      and (
        (a.upload_status = 'ready' and exists (select 1 from storage.objects o where o.bucket_id = a.bucket and o.name = a.storage_path))
        or (a.upload_status = 'reserved' and a.reservation_expires_at > statement_timestamp())
      )
    order by (a.upload_status = 'ready') desc, a.created_at limit 1;
  end if;
  if result.id is null then
    if file_hash is not null and exists (
      select 1 from public.attachments a join storage.objects o on o.bucket_id = a.bucket and o.name = a.storage_path
      where a.user_id = owner_key and a.sha256 = file_hash and a.deleted_at is not null and a.upload_status = 'ready'
    ) then raise exception 'An existing copy is in the trash' using errcode = '23505'; end if;
    if private.attachment_usage(owner_key) + file_size > 900000000 then
      raise exception 'Storage budget exceeded' using errcode = 'P0001';
    end if;
    insert into public.attachments (id, user_id, project_id, original_name, display_name, mime_type, size_bytes,
                                    sha256, storage_path, virtual_folder, reservation_expires_at)
    values (new_id, owner_key, project_key, file_name, file_name, file_type, file_size, file_hash,
            'users/' || owner_key::text || '/' || new_id::text, nullif(btrim(folder_name), ''),
            statement_timestamp() + interval '1 hour')
    returning * into result;
  end if;
  if project_key is not null then
    insert into public.project_attachments (project_id, attachment_id, user_id)
    values (project_key, result.id, owner_key) on conflict do nothing;
  end if;
  return result;
end;
$$;

create function public.finish_attachment(file_key uuid)
returns public.attachments language plpgsql security definer set search_path = '' as $$
declare
  owner_key uuid := auth.uid();
  result public.attachments;
  prior public.attachments;
  actual jsonb;
begin
  if not public.is_authorized_owner() then raise exception 'Not authorized' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(owner_key::text, 3));
  select a.* into strict result from public.attachments a where a.id = file_key and a.user_id = owner_key and a.deleted_at is null for update;
  if result.upload_status = 'ready' then return result; end if;
  select o.metadata into actual from storage.objects o where o.bucket_id = result.bucket and o.name = result.storage_path;
  if not found then raise exception 'Upload not found' using errcode = 'P0002'; end if;
  if actual ->> 'size' is distinct from result.size_bytes::text
    or lower(split_part(actual ->> 'mimetype', ';', 1)) is distinct from result.mime_type then
    update public.attachments set upload_status = 'orphaned', reservation_expires_at = null where id = result.id returning * into result;
    return result;
  end if;
  if result.sha256 is not null then
    select a.* into prior from public.attachments a
    where a.id <> result.id and a.user_id = owner_key and a.sha256 = result.sha256 and a.deleted_at is null and a.upload_status = 'ready';
    if found then
      insert into public.project_attachments (project_id, attachment_id, user_id)
      select project_id, prior.id, owner_key from public.project_attachments where attachment_id = result.id and user_id = owner_key
      on conflict do nothing;
      update public.attachments set upload_status = 'orphaned', reservation_expires_at = null where id = result.id;
      return prior;
    end if;
  end if;
  update public.attachments set upload_status = 'ready', reservation_expires_at = null where id = result.id returning * into result;
  return result;
end;
$$;

create function public.reconcile_attachment(file_key uuid, discard boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_authorized_owner() then raise exception 'Not authorized' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 3));
  update public.attachments a
  set upload_status = case when exists (select 1 from storage.objects o where o.bucket_id = a.bucket and o.name = a.storage_path)
                           then 'orphaned' when discard then 'cancelled' else 'failed' end,
      reservation_expires_at = null
  where a.id = file_key and a.user_id = auth.uid() and a.upload_status <> 'ready';
end;
$$;

drop policy private_files_owner_select on storage.objects;
drop policy private_files_owner_insert on storage.objects;
drop policy private_files_owner_update on storage.objects;

create policy private_files_reserved_insert on storage.objects for insert to authenticated
with check (bucket_id = 'private-files' and (select public.is_authorized_owner()) and exists (
  select 1 from public.attachments a where a.storage_path = name and a.user_id = (select auth.uid())
    and a.upload_status = 'reserved' and a.reservation_expires_at > statement_timestamp() and a.deleted_at is null
    and (metadata ->> 'size' is null or metadata ->> 'size' = a.size_bytes::text)
    and (metadata ->> 'mimetype' is null or lower(split_part(metadata ->> 'mimetype', ';', 1)) = a.mime_type)
));
create policy private_files_confirmed_read on storage.objects for select to authenticated
using (bucket_id = 'private-files' and (select public.is_authorized_owner()) and exists (
  select 1 from public.attachments a where a.storage_path = name and a.user_id = (select auth.uid())
    and a.deleted_at is null and a.upload_status in ('ready', 'orphaned')
));
create policy private_files_orphan_cleanup on storage.objects for delete to authenticated
using (bucket_id = 'private-files' and (select public.is_authorized_owner()) and exists (
  select 1 from public.attachments a where a.storage_path = name and a.user_id = (select auth.uid()) and a.upload_status = 'orphaned'
    and not exists (select 1 from public.document_attachments l where l.attachment_id = a.id)
    and not exists (select 1 from public.task_attachments l where l.attachment_id = a.id)
));

revoke all on function public.attachment_usage(), public.reserve_attachment(text, text, bigint, text, uuid, text),
  public.finish_attachment(uuid), public.reconcile_attachment(uuid, boolean) from public, anon;
grant execute on function public.attachment_usage(), public.reserve_attachment(text, text, bigint, text, uuid, text),
  public.finish_attachment(uuid), public.reconcile_attachment(uuid, boolean) to authenticated;

commit;
