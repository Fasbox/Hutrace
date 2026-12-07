begin;

alter table public.tasks
  add column recurrence_unit text check (recurrence_unit in ('day', 'week', 'month')),
  add column recurrence_every integer check (recurrence_every between 1 and 365),
  add constraint tasks_recurrence_pair check ((recurrence_unit is null) = (recurrence_every is null)),
  add constraint tasks_recurrence_due check (recurrence_unit is null or due_date is not null);

-- Al completar una tarea repetitiva se crea la siguiente (pendiente, con checklist sin marcar y las mismas etiquetas).
-- La tarea completada deja de repetirse, así reabrirla y completarla de nuevo no duplica nada.
create function private.spawn_recurring_task()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  step interval;
  next_due date;
  next_start date;
  created uuid;
  today date := (statement_timestamp() at time zone 'America/Bogota')::date;
begin
  step := make_interval(
    days => case new.recurrence_unit when 'day' then new.recurrence_every when 'week' then 7 * new.recurrence_every else 0 end,
    months => case new.recurrence_unit when 'month' then new.recurrence_every else 0 end
  );
  next_due := (new.due_date + step)::date;
  for i in 1..2000 loop
    exit when next_due >= today;
    next_due := (next_due + step)::date;
  end loop;
  next_start := case when new.start_date is null then null else new.start_date + (next_due - new.due_date) end;

  insert into public.tasks (user_id, project_id, parent_id, title, description, plain_text, priority, status, start_date, due_date, position, recurrence_unit, recurrence_every)
  values (new.user_id, new.project_id, new.parent_id, new.title, new.description, new.plain_text, new.priority, 'pending', next_start, next_due, new.position, new.recurrence_unit, new.recurrence_every)
  returning id into created;
  insert into public.checklist_items (user_id, task_id, title, position)
  select user_id, created, title, position from public.checklist_items where task_id = new.id and user_id = new.user_id and deleted_at is null;
  insert into public.task_tags (task_id, tag_id, user_id)
  select created, tag_id, user_id from public.task_tags where task_id = new.id and user_id = new.user_id;
  update public.tasks set recurrence_unit = null, recurrence_every = null where id = new.id and user_id = new.user_id;
  return null;
end;
$$;

create trigger tasks_spawn_recurring after update of status on public.tasks for each row
  when (new.status = 'completed' and old.status is distinct from 'completed' and new.recurrence_unit is not null and new.deleted_at is null)
  execute function private.spawn_recurring_task();
revoke all on function private.spawn_recurring_task() from public, anon, authenticated;

commit;
