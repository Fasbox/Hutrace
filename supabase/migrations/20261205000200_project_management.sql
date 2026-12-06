begin;

create table public.project_tags (
  project_id uuid not null,
  tag_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  primary key (project_id, tag_id),
  foreign key (project_id, user_id) references public.projects(id, user_id) on delete restrict,
  foreign key (tag_id, user_id) references public.tags(id, user_id) on delete restrict
);

alter table public.project_tags enable row level security;
revoke all on public.project_tags from public, anon, authenticated;
grant select, insert, delete on public.project_tags to authenticated;
create policy project_tags_read on public.project_tags for select to authenticated
using (user_id = (select auth.uid()) and (select public.is_authorized_owner()));
create policy project_tags_add on public.project_tags for insert to authenticated
with check (user_id = (select auth.uid()) and (select public.is_authorized_owner()));
create policy project_tags_remove on public.project_tags for delete to authenticated
using (user_id = (select auth.uid()) and (select public.is_authorized_owner()));
grant delete on public.task_tags to authenticated;
create policy task_tags_remove on public.task_tags for delete to authenticated
using (user_id = (select auth.uid()) and (select public.is_authorized_owner()));

create index tasks_parent_idx on public.tasks (parent_id) where parent_id is not null;

create function public.place_task(task_key uuid, next_status text, anchor_key uuid default null, project_key uuid default null, details jsonb default null)
returns void language plpgsql set search_path = '' as $$
declare
  current_task public.tasks;
  destination uuid;
  destination_parent uuid;
begin
  if not public.is_authorized_owner() then raise exception 'Acceso denegado' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 1));
  select * into strict current_task from public.tasks where id = task_key and deleted_at is null for update;
  destination := coalesce(project_key, current_task.project_id);
  destination_parent := current_task.parent_id;

  if details is not null then
    update public.tasks set
      title = details ->> 'title',
      description = details -> 'description',
      plain_text = details ->> 'plain_text',
      priority = details ->> 'priority',
      start_date = (details ->> 'start_date')::date,
      due_date = (details ->> 'due_date')::date
    where id = task_key;
    if destination = current_task.project_id and next_status = current_task.status and anchor_key is null then
      return;
    end if;
  end if;

  if destination <> current_task.project_id then
    if not exists (select 1 from public.projects where id = destination and archived_at is null and deleted_at is null) then
      raise exception 'El proyecto de destino no está disponible';
    end if;
    destination_parent := null;
    set constraints public.tasks_parent_scope_fk deferred;
    with recursive branch(id) as (
      select task_key union
      select t.id from public.tasks t join branch b on t.parent_id = b.id
    )
    update public.tasks t set project_id = destination, parent_id = case when t.id = task_key then null else t.parent_id end
    from branch b where t.id = b.id;
  end if;

  if anchor_key is not null and not exists (
    select 1 from public.tasks
    where id = anchor_key and id <> task_key and project_id = destination
      and parent_id is not distinct from destination_parent and status = next_status and deleted_at is null
  ) then raise exception 'La posición cambió. Actualiza el tablero e inténtalo de nuevo'; end if;

  with siblings as (
    select id, row_number() over (order by position, created_at, id) * 2 as slot
    from public.tasks
    where id <> task_key and project_id = destination and parent_id is not distinct from destination_parent
      and status = next_status and deleted_at is null
  ), ordering as (
    select id, slot from siblings
    union all
    select task_key, coalesce((select slot - 1 from siblings where id = anchor_key), (select max(slot) + 1 from siblings), 1)
  ), ranked as (
    select id, row_number() over (order by slot) as position from ordering
  )
  update public.tasks t set
    position = r.position,
    status = next_status,
    completed_at = case when next_status = 'completed' then coalesce(t.completed_at, statement_timestamp()) else null end
  from ranked r where t.id = r.id
    and (t.position is distinct from r.position::double precision or t.status is distinct from next_status);
end;
$$;

create function public.trash_task(task_key uuid)
returns void language plpgsql set search_path = '' as $$
begin
  if not public.is_authorized_owner() then raise exception 'Acceso denegado' using errcode = '42501'; end if;
  with recursive branch(id) as (
    select task_key union
    select t.id from public.tasks t join branch b on t.parent_id = b.id
  )
  update public.tasks t set deleted_at = statement_timestamp()
  from branch b where t.id = b.id and t.deleted_at is null;
end;
$$;

create function public.duplicate_task(task_key uuid)
returns uuid language plpgsql set search_path = '' as $$
declare
  source_task public.tasks;
  new_task uuid;
begin
  if not public.is_authorized_owner() then raise exception 'Acceso denegado' using errcode = '42501'; end if;
  select * into strict source_task from public.tasks where id = task_key and deleted_at is null;
  insert into public.tasks (project_id, parent_id, title, description, plain_text, priority, start_date, due_date, position)
  values (source_task.project_id, source_task.parent_id, left(source_task.title, 492) || ' (copia)',
    source_task.description, source_task.plain_text, source_task.priority, source_task.start_date, source_task.due_date,
    coalesce((select max(t.position) + 1 from public.tasks t where t.project_id = source_task.project_id), 1))
  returning id into new_task;
  insert into public.checklist_items (task_id, title, position)
  select new_task, title, position from public.checklist_items where task_id = task_key and deleted_at is null;
  insert into public.task_tags (task_id, tag_id)
  select new_task, tag_id from public.task_tags where task_id = task_key;
  return new_task;
end;
$$;

revoke all on function public.place_task(uuid, text, uuid, uuid, jsonb), public.trash_task(uuid), public.duplicate_task(uuid) from public, anon;
grant execute on function public.place_task(uuid, text, uuid, uuid, jsonb), public.trash_task(uuid), public.duplicate_task(uuid) to authenticated;

commit;
