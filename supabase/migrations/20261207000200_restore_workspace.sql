begin;

create function private.restore_rows(rows jsonb, owner_key uuid, ordered boolean default false)
returns jsonb language sql stable set search_path = '' as $$
  with recursive source as (
    select e from jsonb_array_elements(case when jsonb_typeof(rows) = 'array' then rows else '[]'::jsonb end) e
  ), tree(e, depth) as (
    select e, 0 from source where not ordered or nullif(e ->> 'parent_id', '') is null
    union all
    select s.e, t.depth + 1 from source s join tree t on ordered and s.e ->> 'parent_id' = t.e ->> 'id'
  )
  select coalesce(jsonb_agg(e || jsonb_build_object('user_id', owner_key) order by depth), '[]'::jsonb) from tree;
$$;

create function public.restore_workspace(payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  owner_key uuid := auth.uid();
  started timestamptz := statement_timestamp();
  data jsonb := payload -> 'tables';
  files jsonb;
  counts jsonb;
begin
  if not public.is_authorized_owner() then raise exception 'Not authorized' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(owner_key::text, 2));
  perform pg_advisory_xact_lock(hashtextextended(owner_key::text, 3));
  if jsonb_typeof(payload) <> 'object' or payload ->> 'version' is distinct from '1' or jsonb_typeof(data) <> 'object' then
    raise exception 'Unsupported backup' using errcode = '22023';
  end if;
  if exists (select 1 from public.clients where user_id = owner_key) or exists (select 1 from public.projects where user_id = owner_key)
    or exists (select 1 from public.tasks where user_id = owner_key) or exists (select 1 from public.documents where user_id = owner_key)
    or exists (select 1 from public.attachments where user_id = owner_key) or exists (select 1 from public.tags where user_id = owner_key)
    or exists (select 1 from public.journal_entries where user_id = owner_key) or exists (select 1 from public.resources where user_id = owner_key)
    or exists (select 1 from public.events where user_id = owner_key) or exists (select 1 from public.time_entries where user_id = owner_key) or exists (select 1 from public.finance_entries where user_id = owner_key)
  then raise exception 'Workspace is not empty' using errcode = '55000'; end if;

  insert into public.clients select * from jsonb_populate_recordset(null::public.clients, private.restore_rows(data -> 'clients', owner_key));
  insert into public.projects select * from jsonb_populate_recordset(null::public.projects, private.restore_rows(data -> 'projects', owner_key));
  insert into public.tags select * from jsonb_populate_recordset(null::public.tags, private.restore_rows(data -> 'tags', owner_key));
  insert into public.project_tags select * from jsonb_populate_recordset(null::public.project_tags, private.restore_rows(data -> 'project_tags', owner_key));
  insert into public.tasks select * from jsonb_populate_recordset(null::public.tasks, private.restore_rows(data -> 'tasks', owner_key, true));
  insert into public.checklist_items select * from jsonb_populate_recordset(null::public.checklist_items, private.restore_rows(data -> 'checklist_items', owner_key));
  insert into public.task_tags select * from jsonb_populate_recordset(null::public.task_tags, private.restore_rows(data -> 'task_tags', owner_key));
  insert into public.documents select * from jsonb_populate_recordset(null::public.documents, private.restore_rows(data -> 'documents', owner_key, true));
  insert into public.document_tags select * from jsonb_populate_recordset(null::public.document_tags, private.restore_rows(data -> 'document_tags', owner_key));
  insert into public.document_versions select * from jsonb_populate_recordset(null::public.document_versions, private.restore_rows(data -> 'document_versions', owner_key));
  insert into public.task_documents select * from jsonb_populate_recordset(null::public.task_documents, private.restore_rows(data -> 'task_documents', owner_key));

  select coalesce(jsonb_agg(e || jsonb_build_object(
    'storage_path', 'users/' || owner_key::text || '/' || (e ->> 'id'),
    'upload_status', case when e ->> 'upload_status' = 'ready' then 'reserved' else 'cancelled' end,
    'reservation_expires_at', case when e ->> 'upload_status' = 'ready' then to_jsonb(started + interval '6 hours') else 'null'::jsonb end,
    'deleted_at', null
  )), '[]'::jsonb) into files from jsonb_array_elements(private.restore_rows(data -> 'attachments', owner_key)) e;
  insert into public.attachments select * from jsonb_populate_recordset(null::public.attachments, files);
  insert into public.task_attachments select * from jsonb_populate_recordset(null::public.task_attachments, private.restore_rows(data -> 'task_attachments', owner_key));
  insert into public.document_attachments select * from jsonb_populate_recordset(null::public.document_attachments, private.restore_rows(data -> 'document_attachments', owner_key));
  insert into public.project_attachments select * from jsonb_populate_recordset(null::public.project_attachments, private.restore_rows(data -> 'project_attachments', owner_key));
  insert into public.journal_entries select * from jsonb_populate_recordset(null::public.journal_entries, private.restore_rows(data -> 'journal_entries', owner_key));
  insert into public.resources select * from jsonb_populate_recordset(null::public.resources, private.restore_rows(data -> 'resources', owner_key));
  insert into public.events select * from jsonb_populate_recordset(null::public.events, private.restore_rows(data -> 'events', owner_key));
  insert into public.time_entries select * from jsonb_populate_recordset(null::public.time_entries, private.restore_rows(data -> 'time_entries', owner_key));
  insert into public.project_rates select * from jsonb_populate_recordset(null::public.project_rates, private.restore_rows(data -> 'project_rates', owner_key));
  insert into public.finance_entries select * from jsonb_populate_recordset(null::public.finance_entries, private.restore_rows(data -> 'finance_entries', owner_key));

  delete from public.activity_logs where user_id = owner_key and created_at >= started;
  insert into public.activity_logs select * from jsonb_populate_recordset(null::public.activity_logs, private.restore_rows(data -> 'activity_logs', owner_key));

  select jsonb_build_object(
    'clients', (select count(*) from public.clients where user_id = owner_key),
    'projects', (select count(*) from public.projects where user_id = owner_key),
    'tasks', (select count(*) from public.tasks where user_id = owner_key),
    'documents', (select count(*) from public.documents where user_id = owner_key),
    'files', (select count(*) from public.attachments where user_id = owner_key and upload_status = 'reserved')
  ) into counts;
  return counts;
end;
$$;

revoke all on function private.restore_rows(jsonb, uuid, boolean) from public, anon, authenticated;
revoke all on function public.restore_workspace(jsonb) from public, anon;
grant execute on function public.restore_workspace(jsonb) to authenticated;

commit;
