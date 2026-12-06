begin;

create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_trgm with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.authorized_owners (
  user_id uuid primary key references auth.users(id) on delete restrict,
  provisioned_at timestamptz not null default statement_timestamp(),
  provisioned_by text not null default current_user,
  constraint single_authorized_owner check (user_id is not null)
);

create unique index authorized_owners_singleton_idx on private.authorized_owners ((true));

create or replace function public.is_authorized_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from private.authorized_owners owner
    where owner.user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_authorized_owner() from public;
grant execute on function public.is_authorized_owner() to authenticated;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = statement_timestamp();
  return new;
end;
$$;

create or replace function public.prevent_user_id_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.user_id is distinct from old.user_id then
    raise exception 'user_id is immutable' using errcode = '42501';
  end if;
  return new;
end;
$$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete restrict,
  display_name text,
  avatar_url text,
  timezone text not null default 'America/Bogota',
  locale text not null default 'es-CO',
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  constraint profiles_display_name_length check (char_length(display_name) <= 120)
);

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  name text not null,
  contact_name text,
  email text,
  phone text,
  website text,
  notes text,
  status text not null default 'active' check (status in ('active', 'inactive', 'archived')),
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  archived_at timestamptz,
  deleted_at timestamptz,
  unique (id, user_id),
  constraint clients_name_length check (char_length(name) between 1 and 200),
  constraint clients_website_protocol check (website is null or website ~* '^https?://')
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  client_id uuid,
  name text not null,
  description text,
  icon text,
  color text,
  status text not null default 'planned' check (status in ('planned', 'active', 'paused', 'completed', 'cancelled')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'urgent')),
  start_date date,
  estimated_end_date date,
  completed_at timestamptz,
  objectives text,
  scope text,
  deliverables text,
  is_favorite boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  archived_at timestamptz,
  deleted_at timestamptz,
  unique (id, user_id),
  constraint projects_client_owner_fk foreign key (client_id, user_id) references public.clients(id, user_id) on delete restrict,
  constraint projects_name_length check (char_length(name) between 1 and 200),
  constraint projects_dates_order check (estimated_end_date is null or start_date is null or estimated_end_date >= start_date)
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  project_id uuid not null,
  parent_id uuid,
  title text not null,
  description jsonb not null default '[]'::jsonb,
  plain_text text not null default '',
  status text not null default 'pending' check (status in ('pending', 'in_progress', 'in_review', 'blocked', 'completed', 'cancelled')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'urgent')),
  start_date date,
  due_date date,
  completed_at timestamptz,
  position double precision not null default 0,
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  deleted_at timestamptz,
  unique (id, user_id),
  unique (id, project_id, user_id),
  constraint tasks_project_owner_fk foreign key (project_id, user_id) references public.projects(id, user_id) on delete restrict,
  constraint tasks_parent_scope_fk foreign key (parent_id, project_id, user_id) references public.tasks(id, project_id, user_id) on delete restrict deferrable initially immediate,
  constraint tasks_not_self_parent check (parent_id is null or parent_id <> id),
  constraint tasks_title_length check (char_length(title) between 1 and 500),
  constraint tasks_dates_order check (due_date is null or start_date is null or due_date >= start_date)
);

create table public.checklist_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  task_id uuid not null,
  title text not null,
  is_completed boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  deleted_at timestamptz,
  unique (id, user_id),
  constraint checklist_task_owner_fk foreign key (task_id, user_id) references public.tasks(id, user_id) on delete restrict,
  constraint checklist_title_length check (char_length(title) between 1 and 500)
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  project_id uuid,
  parent_id uuid,
  document_type text not null default 'document' check (document_type in ('document', 'note')),
  title text not null default 'Sin título',
  icon text,
  content jsonb not null default '[]'::jsonb,
  plain_text text not null default '',
  schema_version integer not null default 1 check (schema_version > 0),
  revision bigint not null default 1 check (revision > 0),
  position double precision not null default 0,
  is_pinned boolean not null default false,
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  deleted_at timestamptz,
  unique (id, user_id),
  constraint documents_project_owner_fk foreign key (project_id, user_id) references public.projects(id, user_id) on delete restrict,
  constraint documents_parent_owner_fk foreign key (parent_id, user_id) references public.documents(id, user_id) on delete restrict deferrable initially immediate,
  constraint documents_not_self_parent check (parent_id is null or parent_id <> id),
  constraint documents_title_length check (char_length(title) between 1 and 500),
  constraint note_without_parent check (document_type <> 'note' or parent_id is null)
);

create table public.attachments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  project_id uuid,
  bucket text not null default 'private-files' check (bucket = 'private-files'),
  storage_path text not null,
  original_name text not null,
  display_name text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes between 0 and 20971520),
  sha256 text,
  upload_status text not null default 'reserved' check (upload_status in ('reserved', 'uploading', 'ready', 'failed', 'cancelled', 'orphaned')),
  virtual_folder text,
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  deleted_at timestamptz,
  unique (id, user_id),
  unique (storage_path),
  constraint attachments_project_owner_fk foreign key (project_id, user_id) references public.projects(id, user_id) on delete restrict,
  constraint attachments_sha256_format check (sha256 is null or sha256 ~ '^[a-f0-9]{64}$'),
  constraint attachments_storage_path check (storage_path = 'users/' || user_id::text || '/' || id::text),
  constraint attachments_mime_allowlist check (mime_type = any (array['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.openxmlformats-officedocument.presentationml.presentation','text/plain','text/markdown','text/csv','application/json','application/xml','text/xml','image/png','image/jpeg','image/webp','image/gif','application/zip']))
);

create table public.task_attachments (
  task_id uuid not null,
  attachment_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  created_at timestamptz not null default statement_timestamp(),
  primary key (task_id, attachment_id),
  constraint task_attachments_task_owner_fk foreign key (task_id, user_id) references public.tasks(id, user_id) on delete restrict,
  constraint task_attachments_file_owner_fk foreign key (attachment_id, user_id) references public.attachments(id, user_id) on delete restrict
);

create table public.document_attachments (
  document_id uuid not null,
  attachment_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  created_at timestamptz not null default statement_timestamp(),
  primary key (document_id, attachment_id),
  constraint document_attachments_document_owner_fk foreign key (document_id, user_id) references public.documents(id, user_id) on delete restrict,
  constraint document_attachments_file_owner_fk foreign key (attachment_id, user_id) references public.attachments(id, user_id) on delete restrict
);

create table public.task_documents (
  task_id uuid not null,
  document_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  created_at timestamptz not null default statement_timestamp(),
  primary key (task_id, document_id),
  constraint task_documents_task_owner_fk foreign key (task_id, user_id) references public.tasks(id, user_id) on delete restrict,
  constraint task_documents_document_owner_fk foreign key (document_id, user_id) references public.documents(id, user_id) on delete restrict
);

create table public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  project_id uuid not null,
  entry_type text not null check (entry_type in ('meeting','progress','decision','problem','commitment','technical_change','deliverable','milestone','system')),
  title text not null,
  content jsonb not null default '[]'::jsonb,
  plain_text text not null default '',
  occurred_at timestamptz not null default statement_timestamp(),
  is_system boolean not null default false,
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  deleted_at timestamptz,
  unique (id, user_id),
  constraint journal_project_owner_fk foreign key (project_id, user_id) references public.projects(id, user_id) on delete restrict,
  constraint journal_title_length check (char_length(title) between 1 and 500)
);

create table public.resources (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  project_id uuid not null,
  name text not null,
  url text not null,
  description text,
  category text not null check (category in ('github','documentation','drive','development','testing','production','reference')),
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  deleted_at timestamptz,
  unique (id, user_id),
  constraint resources_project_owner_fk foreign key (project_id, user_id) references public.projects(id, user_id) on delete restrict,
  constraint resources_safe_protocol check (url ~* '^https?://')
);

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  name text not null,
  color text,
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  unique (id, user_id),
  unique (user_id, name),
  constraint tags_name_length check (char_length(name) between 1 and 80)
);

create table public.task_tags (
  task_id uuid not null,
  tag_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  primary key (task_id, tag_id),
  constraint task_tags_task_owner_fk foreign key (task_id, user_id) references public.tasks(id, user_id) on delete restrict,
  constraint task_tags_tag_owner_fk foreign key (tag_id, user_id) references public.tags(id, user_id) on delete restrict
);

create table public.document_tags (
  document_id uuid not null,
  tag_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  primary key (document_id, tag_id),
  constraint document_tags_document_owner_fk foreign key (document_id, user_id) references public.documents(id, user_id) on delete restrict,
  constraint document_tags_tag_owner_fk foreign key (tag_id, user_id) references public.tags(id, user_id) on delete restrict
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  project_id uuid,
  title text not null,
  event_type text not null check (event_type in ('manual','meeting','deliverable','milestone')),
  starts_at timestamptz,
  ends_at timestamptz,
  all_day_date date,
  all_day_end_date date,
  description text,
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  deleted_at timestamptz,
  unique (id, user_id),
  constraint events_project_owner_fk foreign key (project_id, user_id) references public.projects(id, user_id) on delete restrict,
  constraint events_time_kind check ((all_day_date is not null and starts_at is null) or (all_day_date is null and starts_at is not null)),
  constraint events_timestamps_order check (ends_at is null or starts_at is null or ends_at >= starts_at),
  constraint events_dates_order check (all_day_end_date is null or all_day_date is null or all_day_end_date >= all_day_date)
);

create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  project_id uuid,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  summary text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default statement_timestamp(),
  unique (id, user_id),
  constraint activity_project_owner_fk foreign key (project_id, user_id) references public.projects(id, user_id) on delete restrict,
  constraint activity_summary_length check (char_length(summary) <= 500)
);

create table public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete restrict default auth.uid(),
  theme text not null default 'system' check (theme in ('light','dark','system')),
  accent_color text not null default 'blue',
  sidebar_collapsed boolean not null default false,
  timezone text not null default 'America/Bogota',
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp()
);

create or replace function public.validate_task_hierarchy()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.parent_id is null then return new; end if;
  if exists (
    with recursive ancestors as (
      select t.id, t.parent_id from public.tasks t where t.id = new.parent_id and t.user_id = new.user_id
      union all
      select t.id, t.parent_id from public.tasks t join ancestors a on t.id = a.parent_id where t.user_id = new.user_id
    ) select 1 from ancestors where id = new.id
  ) then raise exception 'task hierarchy cycle' using errcode = '23514'; end if;
  return new;
end;
$$;

create or replace function public.validate_document_hierarchy()
returns trigger
language plpgsql
set search_path = ''
as $$
declare parent_project uuid;
begin
  if new.parent_id is null then return new; end if;
  select d.project_id into parent_project from public.documents d where d.id = new.parent_id and d.user_id = new.user_id;
  if parent_project is distinct from new.project_id then raise exception 'document parent must belong to the same project' using errcode = '23514'; end if;
  if exists (
    with recursive ancestors as (
      select d.id, d.parent_id from public.documents d where d.id = new.parent_id and d.user_id = new.user_id
      union all
      select d.id, d.parent_id from public.documents d join ancestors a on d.id = a.parent_id where d.user_id = new.user_id
    ) select 1 from ancestors where id = new.id
  ) then raise exception 'document hierarchy cycle' using errcode = '23514'; end if;
  return new;
end;
$$;

create or replace function public.extract_document_plain_text(source jsonb)
returns text
language sql
immutable
set search_path = ''
as $$
  select coalesce(string_agg(value #>> '{}', ' ' order by ordinal), '')
  from jsonb_path_query(source, '$.**.text') with ordinality as text_nodes(value, ordinal)
  where jsonb_typeof(value) = 'string';
$$;

create or replace function public.save_document_revision(
  document_id uuid,
  expected_revision bigint,
  next_content jsonb,
  next_schema_version integer default 1
)
returns public.documents
language plpgsql
security definer
set search_path = ''
as $$
declare saved public.documents;
begin
  if not public.is_authorized_owner() then raise exception 'not authorized' using errcode = '42501'; end if;
  update public.documents d
     set content = next_content,
         plain_text = public.extract_document_plain_text(next_content),
         schema_version = next_schema_version,
         revision = d.revision + 1
   where d.id = document_id and d.user_id = auth.uid() and d.revision = expected_revision and d.deleted_at is null
   returning d.* into saved;
  if not found then raise exception 'document revision conflict' using errcode = '40001'; end if;
  return saved;
end;
$$;

revoke all on function public.save_document_revision(uuid,bigint,jsonb,integer) from public;
grant execute on function public.save_document_revision(uuid,bigint,jsonb,integer) to authenticated;

create trigger tasks_validate_hierarchy before insert or update of parent_id, project_id on public.tasks for each row execute function public.validate_task_hierarchy();
create trigger documents_validate_hierarchy before insert or update of parent_id, project_id on public.documents for each row execute function public.validate_document_hierarchy();

do $$
declare table_name text;
begin
  foreach table_name in array array['clients','projects','tasks','checklist_items','documents','attachments','journal_entries','resources','tags','events'] loop
    execute format('create trigger %I_set_updated_at before update on public.%I for each row execute function public.set_updated_at()', table_name, table_name);
    execute format('create trigger %I_prevent_owner_change before update on public.%I for each row execute function public.prevent_user_id_change()', table_name, table_name);
  end loop;
  create trigger profiles_set_updated_at before update on public.profiles for each row execute function public.set_updated_at();
  create trigger user_preferences_set_updated_at before update on public.user_preferences for each row execute function public.set_updated_at();
end $$;

create or replace function private.create_owner_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  select u.id, coalesce(u.raw_user_meta_data ->> 'full_name', split_part(u.email, '@', 1)), u.raw_user_meta_data ->> 'avatar_url'
  from auth.users u where u.id = new.user_id
  on conflict (id) do nothing;
  insert into public.user_preferences (user_id) values (new.user_id) on conflict (user_id) do nothing;
  return new;
end;
$$;

create trigger authorized_owner_create_profile after insert on private.authorized_owners for each row execute function private.create_owner_profile();

create index clients_user_active_idx on public.clients (user_id, updated_at desc) where deleted_at is null and archived_at is null;
create index projects_user_active_idx on public.projects (user_id, status, updated_at desc) where deleted_at is null and archived_at is null;
create index projects_name_trgm_idx on public.projects using gin (lower(name) extensions.gin_trgm_ops) where deleted_at is null;
create index tasks_project_status_position_idx on public.tasks (project_id, status, position) where deleted_at is null;
create index tasks_user_due_idx on public.tasks (user_id, due_date) where deleted_at is null and status not in ('completed','cancelled');
create index tasks_title_trgm_idx on public.tasks using gin (lower(title) extensions.gin_trgm_ops) where deleted_at is null;
create index documents_parent_position_idx on public.documents (user_id, parent_id, position) where deleted_at is null;
create index documents_plain_text_trgm_idx on public.documents using gin (lower(plain_text) extensions.gin_trgm_ops) where deleted_at is null;
create index attachments_user_project_idx on public.attachments (user_id, project_id, updated_at desc) where deleted_at is null;
create unique index attachments_ready_hash_idx on public.attachments (user_id, sha256) where deleted_at is null and upload_status = 'ready' and sha256 is not null;
create index journal_project_occurred_idx on public.journal_entries (project_id, occurred_at desc) where deleted_at is null;
create index events_user_starts_idx on public.events (user_id, starts_at) where deleted_at is null;
create index events_user_date_idx on public.events (user_id, all_day_date) where deleted_at is null;
create index activity_user_created_idx on public.activity_logs (user_id, created_at desc);

alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;

create policy profiles_owner_select on public.profiles for select to authenticated using (id = auth.uid() and public.is_authorized_owner());
create policy profiles_owner_update on public.profiles for update to authenticated using (id = auth.uid() and public.is_authorized_owner()) with check (id = auth.uid() and public.is_authorized_owner());
create policy preferences_owner_select on public.user_preferences for select to authenticated using (user_id = auth.uid() and public.is_authorized_owner());
create policy preferences_owner_update on public.user_preferences for update to authenticated using (user_id = auth.uid() and public.is_authorized_owner()) with check (user_id = auth.uid() and public.is_authorized_owner());

do $$
declare table_name text;
begin
  foreach table_name in array array['clients','projects','tasks','checklist_items','documents','attachments','task_attachments','document_attachments','task_documents','journal_entries','resources','tags','task_tags','document_tags','events','activity_logs'] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('create policy %I_owner_select on public.%I for select to authenticated using (user_id = auth.uid() and public.is_authorized_owner())', table_name, table_name);
    execute format('create policy %I_owner_insert on public.%I for insert to authenticated with check (user_id = auth.uid() and public.is_authorized_owner())', table_name, table_name);
    execute format('create policy %I_owner_update on public.%I for update to authenticated using (user_id = auth.uid() and public.is_authorized_owner()) with check (user_id = auth.uid() and public.is_authorized_owner())', table_name, table_name);
  end loop;
end $$;

revoke all on all tables in schema public from anon;
grant select, insert, update on all tables in schema public to authenticated;
revoke delete on all tables in schema public from authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('private-files', 'private-files', false, 20971520, array['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.openxmlformats-officedocument.presentationml.presentation','text/plain','text/markdown','text/csv','application/json','application/xml','text/xml','image/png','image/jpeg','image/webp','image/gif','application/zip'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy private_files_owner_select on storage.objects for select to authenticated
using (bucket_id = 'private-files' and public.is_authorized_owner() and (storage.foldername(name))[1] = 'users' and (storage.foldername(name))[2] = auth.uid()::text);
create policy private_files_owner_insert on storage.objects for insert to authenticated
with check (bucket_id = 'private-files' and public.is_authorized_owner() and (storage.foldername(name))[1] = 'users' and (storage.foldername(name))[2] = auth.uid()::text);
create policy private_files_owner_update on storage.objects for update to authenticated
using (bucket_id = 'private-files' and public.is_authorized_owner() and (storage.foldername(name))[1] = 'users' and (storage.foldername(name))[2] = auth.uid()::text)
with check (bucket_id = 'private-files' and public.is_authorized_owner() and (storage.foldername(name))[1] = 'users' and (storage.foldername(name))[2] = auth.uid()::text);

commit;
