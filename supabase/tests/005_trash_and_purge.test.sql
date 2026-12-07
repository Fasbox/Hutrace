begin;
select plan(22);

insert into auth.users (id, aud, role, email, email_confirmed_at)
values ('11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated', 'owner@example.test', now()),
       ('22222222-2222-4222-8222-222222222222', 'authenticated', 'authenticated', 'other@example.test', now());
insert into private.authorized_owners (user_id) values ('11111111-1111-4111-8111-111111111111');

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
insert into public.projects (id, name) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Sitio');
insert into public.tasks (id, project_id, title) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Padre');
insert into public.tasks (id, project_id, parent_id, title) values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Hija');
insert into public.resources (id, project_id, name, url, category) values ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Guía', 'https://example.test/guia', 'reference');

select throws_ok($$select public.purge_trashed('task', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')$$, '23503', null, 'No purga elementos fuera de la papelera');
select lives_ok($$select public.trash_task('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')$$, 'Envía la rama a la papelera');
select throws_ok($$select public.restore_trashed('task', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc')$$, '23514', null, 'No restaura una hija con el padre en la papelera');
select lives_ok($$select public.restore_trashed('task', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')$$, 'Restaura el padre');
select is((select deleted_at is null from public.tasks where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'), true, 'El padre vuelve a estar activo');
update public.projects set deleted_at = now() where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
select throws_ok($$select public.restore_trashed('task', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')$$, '23514', null, 'No restaura tareas con el proyecto en la papelera');
select lives_ok($$select public.restore_trashed('project', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')$$, 'Restaura el proyecto');
update public.resources set deleted_at = now() where id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
select lives_ok($$select public.purge_trashed('resource', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd')$$, 'Purga un recurso de la papelera');
select is((select count(*) from public.resources), 0::bigint, 'El recurso desaparece');
select throws_ok($$select public.purge_trashed('task', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')$$, '23503', null, 'Una tarea activa no se purga');
select lives_ok($$select public.reserve_attachment('viejo.txt', 'text/plain', 5, null, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')$$, 'Reserva un archivo');
reset role;
update public.attachments set upload_status = 'ready', reservation_expires_at = null;
set local role authenticated;
select throws_ok($$select public.begin_file_purge((select id from public.attachments))$$, '23503', null, 'No purga archivos fuera de la papelera');
update public.attachments set deleted_at = now();
select lives_ok($$select public.begin_file_purge((select id from public.attachments))$$, 'Prepara la purga de un archivo en la papelera');
select is((select upload_status from public.attachments), 'orphaned', 'Marca el archivo para borrar su objeto');
select lives_ok($$select public.finish_file_purge((select id from public.attachments))$$, 'Elimina el registro cuando el objeto ya no existe');
select is((select count(*) from public.attachments), 0::bigint, 'No queda rastro del archivo');
select lives_ok($$select public.reserve_attachment('queda.txt', 'text/plain', 5, null, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')$$, 'Reserva otro archivo');
reset role;
update public.attachments set upload_status = 'ready', reservation_expires_at = null;
set local role authenticated;
update public.projects set deleted_at = now() where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
select throws_ok($$select public.purge_trashed('project', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')$$, '23503', null, 'No purga un proyecto con archivos');
reset role;
delete from public.project_attachments;
delete from public.attachments;
set local role authenticated;
select lives_ok($$select public.purge_trashed('project', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')$$, 'Purga el proyecto con sus tareas y contenido');
select is((select count(*) from public.projects) + (select count(*) from public.tasks) + (select count(*) from public.resources), 0::bigint, 'No queda contenido del proyecto');
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
select throws_ok($$select public.restore_trashed('project', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')$$, '42501', null, 'Otra cuenta no puede restaurar');
select throws_ok($$select public.purge_trashed('resource', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd')$$, '42501', null, 'Otra cuenta no puede purgar');
reset role;
select * from finish();
rollback;
