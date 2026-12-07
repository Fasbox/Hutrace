begin;
select plan(10);

insert into auth.users (id, aud, role, email, email_confirmed_at)
values ('11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated', 'owner@example.test', now());
insert into private.authorized_owners (user_id) values ('11111111-1111-4111-8111-111111111111');

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
insert into public.projects (id, name) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Sitio');
insert into public.tags (id, name) values ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 'Mensual');

select throws_ok($$insert into public.tasks (project_id, title, recurrence_unit, recurrence_every) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Sin fecha', 'week', 1)$$, '23514', null, 'Exige vencimiento para repetirse');
select throws_ok($$insert into public.tasks (project_id, title, due_date, recurrence_unit) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Incompleta', current_date, 'week')$$, '23514', null, 'Exige unidad e intervalo juntos');

insert into public.tasks (id, project_id, title, due_date, start_date, recurrence_unit, recurrence_every)
values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Informe semanal', current_date + 3, current_date + 1, 'week', 1);
insert into public.checklist_items (task_id, title, is_completed) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Revisar métricas', true);
insert into public.task_tags (task_id, tag_id) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee');
update public.tasks set status = 'completed' where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

select is((select count(*) from public.tasks where title = 'Informe semanal'), 2::bigint, 'Crea la siguiente tarea');
select is((select due_date from public.tasks where title = 'Informe semanal' and status = 'pending'), current_date + 10, 'La siguiente vence una semana después');
select is((select start_date from public.tasks where title = 'Informe semanal' and status = 'pending'), current_date + 8, 'Conserva la distancia entre inicio y vencimiento');
select is((select count(*) from public.checklist_items where task_id = (select id from public.tasks where status = 'pending')), 1::bigint, 'Copia el checklist');
select is((select is_completed from public.checklist_items where task_id = (select id from public.tasks where status = 'pending')), false, 'El checklist copiado empieza sin marcar');
select is((select count(*) from public.task_tags where task_id = (select id from public.tasks where status = 'pending')), 1::bigint, 'Copia las etiquetas');
select is((select recurrence_unit from public.tasks where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'), null, 'La tarea completada deja de repetirse');

update public.tasks set status = 'pending' where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
update public.tasks set status = 'completed' where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
select is((select count(*) from public.tasks where title = 'Informe semanal'), 2::bigint, 'Reabrir y completar no duplica');

insert into public.tasks (id, project_id, title, due_date, recurrence_unit, recurrence_every)
values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Factura', current_date - 100, 'month', 1);
update public.tasks set status = 'completed' where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
select ok((select due_date >= current_date from public.tasks where title = 'Factura' and status = 'pending'), 'Salta las fechas ya pasadas');

reset role;
select * from finish();
rollback;
