begin;
select plan(14);

insert into auth.users (id, aud, role, email, email_confirmed_at)
values ('11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated', 'owner@example.test', now()),
       ('22222222-2222-4222-8222-222222222222', 'authenticated', 'authenticated', 'other@example.test', now());
insert into private.authorized_owners (user_id) values ('11111111-1111-4111-8111-111111111111');

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
insert into public.projects (id, name) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Sitio'), ('a2a2a2a2-a2a2-4a2a-8a2a-a2a2a2a2a2a2', 'Otro');
insert into public.tasks (id, project_id, title) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Maquetar');

select lives_ok($$select public.start_timer('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Diseño')$$, 'Arranca un temporizador');
select is((select count(*) from public.time_entries where ended_at is null), 1::bigint, 'Hay un único temporizador activo');
select lives_ok($$select public.start_timer('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')$$, 'Arrancar otro detiene el anterior');
select is((select count(*) from public.time_entries where ended_at is not null), 1::bigint, 'La entrada anterior queda cerrada');
select throws_ok($$insert into public.time_entries (project_id, started_at) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', now())$$, '23505', null, 'La base de datos impide dos temporizadores activos');
select ok((select (public.stop_timer()).ended_at > (select min(started_at) from public.time_entries)), 'Detiene el temporizador');
select is((public.stop_timer()).id, null, 'Detener sin temporizador activo no falla');
select throws_ok($$insert into public.time_entries (project_id, started_at, ended_at) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', now(), now() - interval '1 hour')$$, '23514', null, 'Rechaza un fin anterior al inicio');
select throws_ok($$insert into public.time_entries (project_id, started_at, ended_at) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', now() - interval '30 hours', now())$$, '23514', null, 'Rechaza entradas de más de 24 horas');
select throws_ok($$insert into public.time_entries (project_id, task_id, started_at, ended_at) values ('a2a2a2a2-a2a2-4a2a-8a2a-a2a2a2a2a2a2', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', now() - interval '1 hour', now())$$, '23503', null, 'Rechaza una tarea de otro proyecto');
update public.projects set archived_at = now() where id = 'a2a2a2a2-a2a2-4a2a-8a2a-a2a2a2a2a2a2';
select throws_ok($$select public.start_timer('a2a2a2a2-a2a2-4a2a-8a2a-a2a2a2a2a2a2')$$, '23503', null, 'No cuenta tiempo en proyectos archivados');
select throws_ok($$update public.time_entries set user_id = '22222222-2222-4222-8222-222222222222'$$, '42501', null, 'No permite cambiar el propietario');
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
select is((select count(*) from public.time_entries), 0::bigint, 'Otra cuenta no ve el tiempo');
select throws_ok($$select public.start_timer('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')$$, '42501', null, 'Otra cuenta no puede arrancar temporizadores');

reset role;
select * from finish();
rollback;
