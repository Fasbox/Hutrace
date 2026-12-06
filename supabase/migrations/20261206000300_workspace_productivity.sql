begin;

create extension if not exists unaccent with schema extensions;

alter table public.journal_entries
  add column task_id uuid,
  add column document_id uuid,
  add column attachment_id uuid,
  add column converted_task_id uuid,
  add constraint journal_task_owner_fk foreign key (task_id, user_id) references public.tasks(id, user_id),
  add constraint journal_document_owner_fk foreign key (document_id, user_id) references public.documents(id, user_id),
  add constraint journal_attachment_owner_fk foreign key (attachment_id, user_id) references public.attachments(id, user_id),
  add constraint journal_converted_task_owner_fk foreign key (converted_task_id, user_id) references public.tasks(id, user_id);

revoke insert, update on public.journal_entries from authenticated;
grant insert (project_id, entry_type, title, content, plain_text, occurred_at, task_id, document_id, attachment_id),
      update (entry_type, title, content, plain_text, occurred_at, task_id, document_id, attachment_id, deleted_at)
  on public.journal_entries to authenticated;
revoke insert, update on public.activity_logs from authenticated;

alter table public.resources
  add constraint resources_url_without_credentials check (
    url ~* '^https?://[^/@?#[:space:]]+([/?#]|$)' and url !~ '[[:space:][:cntrl:]\\]'
  ) not valid;

alter table public.events
  add constraint events_matching_time_kind check (
    (starts_at is null and ends_at is null)
    or (all_day_date is null and all_day_end_date is null)
  ) not valid;

create function public.convert_note(note_key uuid, project_key uuid, make_task boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  owner_key uuid := auth.uid();
  note public.documents;
  result uuid;
begin
  if not public.is_authorized_owner() then raise exception 'Not authorized' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(owner_key::text, 2));
  if not exists (select 1 from public.projects where id = project_key and user_id = owner_key and deleted_at is null and archived_at is null)
  then raise exception 'Project unavailable' using errcode = '23503'; end if;
  select * into note from public.documents where id = note_key and user_id = owner_key and deleted_at is null for update;
  if not found then raise exception 'Note unavailable' using errcode = '23503'; end if;
  if not make_task and note.document_type = 'document' and note.project_id = project_key then return note.id; end if;
  if note.document_type <> 'note' then raise exception 'Note unavailable' using errcode = '23503'; end if;
  if note.project_id is not null and not exists (
    select 1 from public.projects where id = note.project_id and user_id = owner_key and archived_at is null and deleted_at is null
  ) then raise exception 'Note project unavailable' using errcode = '23503'; end if;
  if not make_task then
    update public.documents set document_type = 'document', project_id = project_key where id = note.id;
    return note.id;
  end if;
  insert into public.tasks (user_id, project_id, title, plain_text)
  values (owner_key, project_key, note.title, left(note.plain_text, 20000)) returning id into result;
  insert into public.task_documents (task_id, document_id, user_id) values (result, note.id, owner_key);
  return result;
end;
$$;

create function public.commitment_to_task(entry_key uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  owner_key uuid := auth.uid();
  entry public.journal_entries;
  result uuid;
begin
  if not public.is_authorized_owner() then raise exception 'Not authorized' using errcode = '42501'; end if;
  select * into entry from public.journal_entries
  where id = entry_key and user_id = owner_key and deleted_at is null and entry_type = 'commitment' and not is_system for update;
  if not found or not exists (
    select 1 from public.projects where id = entry.project_id and user_id = owner_key and deleted_at is null and archived_at is null
  ) then raise exception 'Commitment unavailable' using errcode = '23503'; end if;
  if entry.converted_task_id is not null then return entry.converted_task_id; end if;
  insert into public.tasks (user_id, project_id, title, plain_text)
  values (owner_key, entry.project_id, entry.title, left(entry.plain_text, 20000)) returning id into result;
  update public.journal_entries set converted_task_id = result where id = entry.id;
  return result;
end;
$$;

revoke all on function public.convert_note(uuid, uuid, boolean), public.commitment_to_task(uuid) from public, anon;
grant execute on function public.convert_note(uuid, uuid, boolean), public.commitment_to_task(uuid) to authenticated;

create function private.record_workspace_activity()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  row_data jsonb := to_jsonb(new);
  prior jsonb;
  project_key uuid;
  kind text := tg_argv[0];
  verb text := 'created';
begin
  if tg_table_name = 'attachments' and row_data ->> 'upload_status' <> 'ready' then return new; end if;
  if tg_table_name = 'journal_entries' and row_data ->> 'is_system' = 'true' then return new; end if;
  if tg_table_name = 'documents' then kind := row_data ->> 'document_type'; end if;
  if tg_op = 'UPDATE' then
    prior := to_jsonb(old);
    if tg_table_name = 'attachments' and prior ->> 'upload_status' = 'ready' then return new; end if;
    verb := case
      when prior ->> 'deleted_at' is null and row_data ->> 'deleted_at' is not null then 'trashed'
      when prior ->> 'deleted_at' is not null and row_data ->> 'deleted_at' is null then 'restored'
      when prior ->> 'archived_at' is distinct from row_data ->> 'archived_at' then 'archive_changed'
      when prior ->> 'status' is distinct from row_data ->> 'status' then 'status_changed'
      when prior ->> 'revision' is distinct from row_data ->> 'revision' then 'edited'
      else 'updated'
    end;
    if verb = 'updated' and tg_table_name in ('tasks', 'projects', 'documents')
      and (prior - array['updated_at','position']) = (row_data - array['updated_at','position']) then return new; end if;
    if verb = 'edited' and exists (
      select 1 from public.activity_logs where user_id = new.user_id and entity_id = new.id
        and entity_type = kind and action = 'edited' and created_at > statement_timestamp() - interval '10 minutes'
    ) then return new; end if;
    if tg_table_name = 'attachments' then verb := 'created'; end if;
  end if;
  project_key := case when tg_table_name = 'projects' then new.id else (row_data ->> 'project_id')::uuid end;
  insert into public.activity_logs (user_id, project_id, action, entity_type, entity_id, summary)
  values (new.user_id, project_key, verb, kind, new.id, '');
  return new;
end;
$$;

create trigger project_activity after insert or update on public.projects for each row execute function private.record_workspace_activity('project');
create trigger task_activity after insert or update on public.tasks for each row execute function private.record_workspace_activity('task');
create trigger document_activity after insert or update on public.documents for each row execute function private.record_workspace_activity('document');
create trigger journal_activity after insert or update on public.journal_entries for each row execute function private.record_workspace_activity('journal');
create trigger resource_activity after insert or update on public.resources for each row execute function private.record_workspace_activity('resource');
create trigger event_activity after insert or update on public.events for each row execute function private.record_workspace_activity('event');
create trigger file_activity after insert or update of upload_status on public.attachments for each row execute function private.record_workspace_activity('file');
create index activity_entity_edit_idx on public.activity_logs (user_id, entity_id, created_at desc) where action = 'edited';

create function public.workspace_normal(value text) returns text
language sql immutable strict parallel safe set search_path = '' as $$
  select lower(extensions.unaccent('extensions.unaccent'::regdictionary, left(value, 50000)));
$$;

create function public.workspace_terms(value text) returns tsvector
language sql immutable strict parallel safe set search_path = '' as $$
  select to_tsvector('pg_catalog.spanish'::regconfig, public.workspace_normal(value));
$$;

create index clients_workspace_search_idx on public.clients
  using gin (public.workspace_terms(name || ' ' || coalesce(contact_name,'') || ' ' || coalesce(email,'') || ' ' || coalesce(notes,'')))
  where deleted_at is null;
create index projects_workspace_search_idx on public.projects
  using gin (public.workspace_terms(name || ' ' || coalesce(description,'') || ' ' || coalesce(objectives,'') || ' ' || coalesce(scope,'') || ' ' || coalesce(deliverables,'')))
  where deleted_at is null;
create index tasks_workspace_search_idx on public.tasks
  using gin (public.workspace_terms(title || ' ' || plain_text))
  where deleted_at is null;
create index documents_workspace_search_idx on public.documents
  using gin (public.workspace_terms(title || ' ' || plain_text))
  where deleted_at is null;
create index attachments_workspace_search_idx on public.attachments
  using gin (public.workspace_terms(display_name || ' ' || original_name || ' ' || coalesce(virtual_folder,'') || ' ' || mime_type))
  where deleted_at is null;
create index journal_entries_workspace_search_idx on public.journal_entries
  using gin (public.workspace_terms(title || ' ' || plain_text))
  where deleted_at is null;

create function public.search_workspace(phrase text, kind_filter text default null, include_archived boolean default false)
returns table (kind text, id uuid, title text, project_id uuid) language sql stable security invoker set search_path = '' as $$
  with input as (
    select trim(public.workspace_normal(left(phrase, 120))) as term
    where (select public.is_authorized_owner()) and length(trim(phrase)) >= 2
  ), words as (
    select term, websearch_to_tsquery('pg_catalog.spanish'::regconfig, term) as tokens from input
  ), candidates(kind, id, title, project_id, archived, corpus, changed) as (
    select 'client', c.id, c.name, null::uuid, c.archived_at is not null, c.name || ' ' || coalesce(contact_name,'') || ' ' || coalesce(email,'') || ' ' || coalesce(notes,''), c.updated_at
      from public.clients c where c.deleted_at is null
    union all
    select 'project', p.id, p.name, p.id, p.archived_at is not null, p.name || ' ' || coalesce(description,'') || ' ' || coalesce(objectives,'') || ' ' || coalesce(scope,'') || ' ' || coalesce(deliverables,''), p.updated_at
      from public.projects p where p.deleted_at is null
    union all
    select 'task', t.id, t.title, t.project_id, false, t.title || ' ' || t.plain_text, t.updated_at from public.tasks t where t.deleted_at is null
    union all
    select d.document_type, d.id, d.title, d.project_id, false, d.title || ' ' || d.plain_text, d.updated_at
      from public.documents d where d.deleted_at is null
    union all
    select 'file', a.id, a.display_name, a.project_id, false, a.display_name || ' ' || original_name || ' ' || coalesce(virtual_folder,'') || ' ' || mime_type, a.updated_at
      from public.attachments a where a.deleted_at is null and a.upload_status = 'ready'
    union all
    select 'journal', j.id, j.title, j.project_id, false, j.title || ' ' || j.plain_text, j.updated_at
      from public.journal_entries j where j.deleted_at is null
  )
  select c.kind, c.id, c.title, c.project_id
  from candidates c cross join words w
  left join public.projects p on p.id = c.project_id
  where (kind_filter is null or c.kind = kind_filter)
    and (c.project_id is null or p.deleted_at is null)
    and (include_archived or (not c.archived and p.archived_at is null))
    and (public.workspace_terms(c.corpus) @@ w.tokens or strpos(public.workspace_normal(c.corpus), w.term) > 0)
  order by (strpos(public.workspace_normal(c.title), w.term) > 0) desc,
    ts_rank(public.workspace_terms(c.corpus), w.tokens) desc, c.changed desc, c.id
  limit 30;
$$;
revoke all on function public.search_workspace(text, text, boolean) from public, anon;
grant execute on function public.search_workspace(text, text, boolean) to authenticated;

commit;
