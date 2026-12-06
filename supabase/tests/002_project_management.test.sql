begin;
select plan(15);

insert into auth.users (id, aud, role, email, email_confirmed_at)
values ('11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated', 'owner@example.test', now()),
       ('22222222-2222-4222-8222-222222222222', 'authenticated', 'authenticated', 'other@example.test', now());
insert into private.authorized_owners (user_id) values ('11111111-1111-4111-8111-111111111111');

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
insert into public.projects (id, name) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Origen'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Destino');
insert into public.tasks (id, project_id, title, position) values
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Primera', 1),
  ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Segunda', 2);
insert into public.tasks (id, project_id, parent_id, title) values
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'Subtarea');
insert into public.checklist_items (task_id, title, is_completed)
values ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'Confirmar entrega', true);
insert into public.tags (id, name) values ('ffffffff-ffff-4fff-8fff-ffffffffffff', 'Entrega');
insert into public.task_tags (task_id, tag_id) values ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'ffffffff-ffff-4fff-8fff-ffffffffffff');
insert into public.project_tags (project_id, tag_id) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'ffffffff-ffff-4fff-8fff-ffffffffffff');

select lives_ok($$select public.place_task('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'pending', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc')$$, 'Permite ordenar una tarea antes de otra');
select is((select position from public.tasks where id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'), 1::double precision, 'El orden se conserva en la base');
select lives_ok($$select public.place_task('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'completed', null, 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')$$, 'La tarea cambia de estado y de proyecto');
set constraints public.tasks_parent_scope_fk immediate;
select is((select project_id from public.tasks where id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'), 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'::uuid, 'La subtarea se mueve con su padre');
select ok((select completed_at is not null from public.tasks where id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'), 'Completar registra la fecha');
select throws_ok(
  $$select public.place_task('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'pending', null, null, '{"title":"", "plain_text":"", "priority":"medium", "description":[]}'::jsonb)$$,
  '23514', null, 'Rechaza una edición inválida'
);
select is((select status from public.tasks where id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'), 'completed', 'Una edición fallida conserva el estado');
select lives_ok($$select public.duplicate_task('dddddddd-dddd-4ddd-8ddd-dddddddddddd')$$, 'Se duplica la tarea');
select is((select count(*) from public.checklist_items c join public.tasks t on t.id = c.task_id where t.title = 'Segunda (copia)' and not c.is_completed), 1::bigint, 'Copia el checklist sin marcarlo');
select is((select count(*) from public.task_tags l join public.tasks t on t.id = l.task_id where t.title = 'Segunda (copia)'), 1::bigint, 'Copia las etiquetas');
select lives_ok($$select public.trash_task('dddddddd-dddd-4ddd-8ddd-dddddddddddd')$$, 'Envía la tarea a la papelera');
select ok((select deleted_at is not null from public.tasks where id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'), 'La subtarea también queda en la papelera');
select is((select count(*) from public.project_tags), 1::bigint, 'El propietario puede consultar etiquetas de proyecto');
delete from public.project_tags;
select is((select count(*) from public.project_tags), 0::bigint, 'El propietario puede quitar etiquetas de proyecto');

select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
select throws_ok($$select public.place_task('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'completed')$$, '42501', 'Acceso denegado', 'Otro usuario no puede mover tareas');

reset role;
select * from finish();
rollback;
