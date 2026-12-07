begin;

create table public.document_versions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  document_id uuid not null,
  revision bigint not null check (revision > 0),
  title text not null,
  content jsonb not null,
  plain_text text not null default '',
  created_at timestamptz not null default statement_timestamp(),
  unique (id, user_id),
  unique (document_id, revision),
  constraint document_versions_document_owner_fk foreign key (document_id, user_id) references public.documents(id, user_id) on delete restrict
);
create index document_versions_document_idx on public.document_versions (document_id, revision desc);

alter table public.document_versions enable row level security;
revoke all on public.document_versions from public, anon, authenticated;
grant select on public.document_versions to authenticated;
create policy document_versions_owner_select on public.document_versions for select to authenticated
  using (user_id = (select auth.uid()) and (select public.is_authorized_owner()));

-- Guarda el estado anterior al cambiar la revisión, como máximo una vez cada 10 minutos, y conserva las 50 más recientes.
create function private.snapshot_document()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.revision is not distinct from new.revision or jsonb_array_length(old.content) = 0 then return new; end if;
  if exists (
    select 1 from public.document_versions v where v.document_id = old.id and v.created_at > statement_timestamp() - interval '10 minutes'
  ) then return new; end if;
  insert into public.document_versions (user_id, document_id, revision, title, content, plain_text)
  values (old.user_id, old.id, old.revision, old.title, old.content, old.plain_text)
  on conflict (document_id, revision) do nothing;
  delete from public.document_versions where id in (
    select id from public.document_versions where document_id = old.id order by revision desc offset 50
  );
  return new;
end;
$$;
create trigger documents_snapshot after update on public.documents for each row execute function private.snapshot_document();

create function public.restore_document_version(version_key uuid)
returns public.documents language plpgsql security definer set search_path = '' as $$
declare
  owner_key uuid := auth.uid();
  version public.document_versions;
  current_doc public.documents;
begin
  if not public.is_authorized_owner() then raise exception 'Not authorized' using errcode = '42501'; end if;
  select * into version from public.document_versions where id = version_key and user_id = owner_key;
  if not found then raise exception 'Version unavailable' using errcode = '23503'; end if;
  select * into current_doc from public.documents where id = version.document_id and user_id = owner_key and deleted_at is null for update;
  if not found then raise exception 'Document unavailable' using errcode = '23503'; end if;
  if jsonb_array_length(current_doc.content) > 0 then
    insert into public.document_versions (user_id, document_id, revision, title, content, plain_text)
    values (owner_key, current_doc.id, current_doc.revision, current_doc.title, current_doc.content, current_doc.plain_text)
    on conflict (document_id, revision) do nothing;
  end if;
  return public.save_document_revision(current_doc.id, current_doc.revision, version.content, current_doc.schema_version);
end;
$$;

revoke all on function private.snapshot_document() from public, anon, authenticated;
revoke all on function public.restore_document_version(uuid) from public, anon;
grant execute on function public.restore_document_version(uuid) to authenticated;

commit;
