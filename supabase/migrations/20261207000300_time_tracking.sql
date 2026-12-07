begin;

create table public.time_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  project_id uuid not null,
  task_id uuid,
  description text not null default '',
  started_at timestamptz not null,
  ended_at timestamptz,
  billable boolean not null default true,
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  deleted_at timestamptz,
  unique (id, user_id),
  constraint time_project_owner_fk foreign key (project_id, user_id) references public.projects(id, user_id) on delete restrict,
  constraint time_task_scope_fk foreign key (task_id, project_id, user_id) references public.tasks(id, project_id, user_id) on delete restrict,
  constraint time_description_length check (char_length(description) <= 500),
  constraint time_range check (ended_at is null or ended_at > started_at),
  constraint time_max_span check (ended_at is null or ended_at - started_at <= interval '24 hours')
);

create unique index time_entries_running_idx on public.time_entries (user_id) where ended_at is null and deleted_at is null;
create index time_entries_user_started_idx on public.time_entries (user_id, started_at desc) where deleted_at is null;
create index time_entries_project_idx on public.time_entries (project_id, started_at desc) where deleted_at is null;

create trigger time_entries_set_updated_at before update on public.time_entries for each row execute function public.set_updated_at();
create trigger time_entries_prevent_owner_change before update on public.time_entries for each row execute function public.prevent_user_id_change();

create function public.validate_time_entry()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' and not exists (
    select 1 from public.projects p where p.id = new.project_id and p.user_id = new.user_id and p.deleted_at is null and p.archived_at is null
  ) then raise exception 'Project unavailable' using errcode = '23503'; end if;
  if new.task_id is not null and (tg_op = 'INSERT' or new.task_id is distinct from old.task_id) and not exists (
    select 1 from public.tasks t where t.id = new.task_id and t.user_id = new.user_id and t.deleted_at is null
  ) then raise exception 'Task unavailable' using errcode = '23503'; end if;
  return new;
end;
$$;
create trigger time_entries_validate before insert or update on public.time_entries for each row execute function public.validate_time_entry();

alter table public.time_entries enable row level security;
revoke all on public.time_entries from public, anon, authenticated;
grant select on public.time_entries to authenticated;
grant insert (project_id, task_id, description, started_at, ended_at, billable) on public.time_entries to authenticated;
grant update (project_id, task_id, description, started_at, ended_at, billable, deleted_at) on public.time_entries to authenticated;
create policy time_entries_owner_select on public.time_entries for select to authenticated
  using (user_id = (select auth.uid()) and (select public.is_authorized_owner()));
create policy time_entries_owner_insert on public.time_entries for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.is_authorized_owner()));
create policy time_entries_owner_update on public.time_entries for update to authenticated
  using (user_id = (select auth.uid()) and (select public.is_authorized_owner()))
  with check (user_id = (select auth.uid()) and (select public.is_authorized_owner()));

-- Detiene el temporizador activo (si lo hay) y arranca otro. Una entrada no puede pasar de 24 h: si se olvidó, se recorta.
create function public.stop_timer()
returns public.time_entries language plpgsql set search_path = '' as $$
declare result public.time_entries;
begin
  if not public.is_authorized_owner() then raise exception 'Not authorized' using errcode = '42501'; end if;
  update public.time_entries set ended_at = least(greatest(clock_timestamp(), started_at + interval '1 second'), started_at + interval '24 hours')
  where user_id = auth.uid() and ended_at is null and deleted_at is null
  returning * into result;
  return result;
end;
$$;

create function public.start_timer(project_key uuid, task_key uuid default null, note text default '')
returns public.time_entries language plpgsql set search_path = '' as $$
declare result public.time_entries;
begin
  if not public.is_authorized_owner() then raise exception 'Not authorized' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 4));
  perform public.stop_timer();
  insert into public.time_entries (project_id, task_id, description, started_at)
  values (project_key, task_key, left(coalesce(note, ''), 500), clock_timestamp())
  returning * into result;
  return result;
end;
$$;

revoke all on function public.stop_timer(), public.start_timer(uuid, uuid, text) from public, anon;
grant execute on function public.stop_timer(), public.start_timer(uuid, uuid, text) to authenticated;

commit;
