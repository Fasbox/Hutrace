begin;

alter table public.documents
  add constraint documents_content_blocks check (jsonb_typeof(content) = 'array');
alter table public.document_attachments add column embedded boolean not null default false;
create index documents_parent_idx on public.documents (parent_id) where parent_id is not null;
create index document_attachments_file_idx on public.document_attachments (attachment_id);
create index task_attachments_file_idx on public.task_attachments (attachment_id);

revoke insert, update on public.documents from authenticated;
grant insert (id, project_id, parent_id, document_type, title, icon, position, is_pinned) on public.documents to authenticated;
grant update (title, icon, is_pinned, position) on public.documents to authenticated;
grant delete on public.task_attachments, public.document_attachments, public.task_documents to authenticated;
create policy task_attachments_owner_unlink on public.task_attachments for delete to authenticated
  using (user_id = (select auth.uid()) and (select public.is_authorized_owner()));
create policy document_attachments_owner_unlink on public.document_attachments for delete to authenticated
  using (user_id = (select auth.uid()) and (select public.is_authorized_owner()) and not embedded);
create policy task_documents_owner_unlink on public.task_documents for delete to authenticated
  using (user_id = (select auth.uid()) and (select public.is_authorized_owner()));

create or replace function public.validate_document_hierarchy()
returns trigger language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 2));
  if new.parent_id is null then return new; end if;
  if not exists (
    select 1 from public.documents d
    where d.id = new.parent_id and d.user_id = new.user_id and d.document_type = 'document'
      and d.project_id is not distinct from new.project_id
      and (d.deleted_at is null or new.deleted_at is not null)
  ) then raise exception 'Invalid parent page' using errcode = '23514'; end if;
  if exists (
    with recursive ancestors(id) as (
      select new.parent_id union
      select d.parent_id from public.documents d join ancestors a on d.id = a.id
      where d.user_id = new.user_id and d.parent_id is not null
    ) select 1 from ancestors where id = new.id
  ) then raise exception 'Page cycle' using errcode = '23514'; end if;
  return new;
end;
$$;

create or replace function public.extract_document_plain_text(source jsonb)
returns text language sql immutable set search_path = '' as $$
  select coalesce(string_agg(value ->> 'text', ' ' order by ordinal), '')
  from jsonb_path_query(source, 'strict $.** ? (@.type == "text")', '{}'::jsonb, true)
       with ordinality as nodes(value, ordinal)
  where jsonb_typeof(value -> 'text') = 'string';
$$;

create or replace function public.save_document_revision(
  document_id uuid, expected_revision bigint, next_content jsonb, next_schema_version integer default 1
)
returns public.documents language plpgsql security definer set search_path = '' as $$
declare
  saved public.documents;
  file_ids uuid[];
begin
  if not public.is_authorized_owner() then raise exception 'Not authorized' using errcode = '42501'; end if;
  if jsonb_typeof(next_content) is distinct from 'array' or pg_column_size(next_content) > 4194304 then
    raise exception 'Invalid document content' using errcode = '23514';
  end if;
  if exists (
    select 1 from jsonb_path_query(next_content, 'strict $.** ? (@.type == "image" || @.type == "file" || @.type == "audio" || @.type == "video")', '{}'::jsonb, true) as b(value)
    where nullif(value #>> '{props,url}', '') is not null
      and value #>> '{props,url}' !~ '^hutrace-file:[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$'
  ) then raise exception 'Only private file references are accepted' using errcode = '23514'; end if;
  select coalesce(array_agg(distinct substring(value #>> '{props,url}' from 14)::uuid), array[]::uuid[])
    into file_ids
  from jsonb_path_query(next_content, 'strict $.** ? (@.type == "image" || @.type == "file" || @.type == "audio" || @.type == "video")', '{}'::jsonb, true) as f(value)
  where value #>> '{props,url}' ~ '^hutrace-file:[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$';

  update public.documents d set content = next_content, plain_text = public.extract_document_plain_text(next_content),
    schema_version = next_schema_version, revision = d.revision + 1
  where d.id = document_id and d.user_id = (select auth.uid()) and d.revision = expected_revision
    and d.deleted_at is null
    and (d.project_id is null or exists (select 1 from public.projects p where p.id = d.project_id and p.archived_at is null and p.deleted_at is null))
  returning d.* into saved;
  if not found then raise exception 'Document revision conflict' using errcode = '40001'; end if;

  if exists (select 1 from unnest(file_ids) f(id) where not exists (
    select 1 from public.attachments a where a.id = f.id and a.user_id = saved.user_id and a.upload_status = 'ready'
  )) then raise exception 'Unknown attachment' using errcode = '23503'; end if;

  delete from public.document_attachments link
  where link.document_id = saved.id and link.user_id = saved.user_id and link.embedded and not (link.attachment_id = any(file_ids));
  insert into public.document_attachments (document_id, attachment_id, user_id, embedded)
  select saved.id, file_id, saved.user_id, true from unnest(file_ids) as f(file_id)
  on conflict on constraint document_attachments_pkey do nothing;
  return saved;
end;
$$;

create function public.move_document(document_key uuid, project_key uuid default null, parent_key uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  owner_key uuid := auth.uid();
  entry record;
begin
  if not public.is_authorized_owner() then raise exception 'Not authorized' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(owner_key::text, 2));
  if not exists (select 1 from public.documents where id = document_key and user_id = owner_key and deleted_at is null) then
    raise exception 'Page unavailable' using errcode = '23503';
  end if;
  if project_key is not null and not exists (
    select 1 from public.projects where id = project_key and user_id = owner_key and archived_at is null and deleted_at is null
  ) then raise exception 'Project unavailable' using errcode = '23503'; end if;

  -- Parents move first, including deleted children that may later be restored.
  for entry in
    with recursive branch(id, depth, path) as (
      select document_key, 0, array[document_key] union all
      select d.id, b.depth + 1, b.path || d.id from public.documents d join branch b on d.parent_id = b.id
      where d.user_id = owner_key and not d.id = any(b.path)
    ) select * from branch order by depth
  loop
    update public.documents d set project_id = project_key,
      parent_id = case when entry.depth = 0 then parent_key else d.parent_id end
    where d.id = entry.id and d.user_id = owner_key;
  end loop;
end;
$$;

create function public.set_document_trash(document_key uuid, trashed boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare root public.documents;
begin
  if not public.is_authorized_owner() then raise exception 'Not authorized' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 2));
  select * into strict root from public.documents where id = document_key and user_id = auth.uid() for update;
  if not trashed and exists (select 1 from public.documents d where d.id = root.parent_id and d.deleted_at is not null) then
    raise exception 'Restore the parent page first' using errcode = '23514';
  end if;
  if trashed = (root.deleted_at is not null) then return; end if;
  with recursive branch(id) as (
    select root.id union
    select d.id from public.documents d join branch b on d.parent_id = b.id where d.user_id = root.user_id
  )
  update public.documents d set deleted_at = case when trashed then statement_timestamp() else null end
  from branch b where d.id = b.id and d.user_id = root.user_id
    and d.deleted_at is not distinct from root.deleted_at;
end;
$$;

create function public.duplicate_document(document_key uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  source public.documents;
  copy_id uuid;
begin
  if not public.is_authorized_owner() then raise exception 'Not authorized' using errcode = '42501'; end if;
  select d.* into strict source from public.documents d where d.id = document_key and d.user_id = auth.uid() and d.deleted_at is null
    and (d.project_id is null or exists (select 1 from public.projects p where p.id = d.project_id and p.archived_at is null and p.deleted_at is null));
  insert into public.documents (user_id, project_id, parent_id, document_type, title, icon, content, plain_text, schema_version)
  values (source.user_id, source.project_id, source.parent_id, source.document_type, left(source.title, 492) || ' (copia)',
          source.icon, source.content, source.plain_text, source.schema_version)
  returning id into copy_id;
  insert into public.document_attachments (document_id, attachment_id, user_id, embedded)
  select copy_id, attachment_id, source.user_id, embedded
  from public.document_attachments where document_id = source.id and user_id = source.user_id;
  return copy_id;
end;
$$;

revoke all on function public.move_document(uuid, uuid, uuid), public.set_document_trash(uuid, boolean),
  public.duplicate_document(uuid) from public, anon;
grant execute on function public.move_document(uuid, uuid, uuid), public.set_document_trash(uuid, boolean),
  public.duplicate_document(uuid) to authenticated;

commit;
