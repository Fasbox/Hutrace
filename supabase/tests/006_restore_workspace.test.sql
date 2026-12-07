begin;
select plan(12);

insert into auth.users (id, aud, role, email, email_confirmed_at)
values ('11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated', 'owner@example.test', now());
insert into private.authorized_owners (user_id) values ('11111111-1111-4111-8111-111111111111');

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
select set_config('request.jwt.claim.role', 'authenticated', true);

insert into public.clients (id, name) values ('c1c1c1c1-c1c1-4c1c-8c1c-c1c1c1c1c1c1', 'Cliente');
insert into public.projects (id, name, client_id) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Sitio', 'c1c1c1c1-c1c1-4c1c-8c1c-c1c1c1c1c1c1');
insert into public.tasks (id, project_id, title) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Padre');
insert into public.tasks (id, project_id, parent_id, title) values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Hija');
insert into public.checklist_items (task_id, title) values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'Paso');
insert into public.documents (id, project_id, title) values ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Raíz');
insert into public.documents (id, project_id, parent_id, title) values ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'Hija');
insert into public.task_documents (task_id, document_id) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee');
select lives_ok($$select public.reserve_attachment('nota.txt', 'text/plain', 10, null, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')$$, 'Reserva un archivo');
insert into public.resources (project_id, name, url, category) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Guía', 'https://example.test/guia', 'reference');
update public.tasks set deleted_at = now() where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

reset role;
update public.attachments set upload_status = 'ready', reservation_expires_at = null;
create temp table backup_payload on commit drop as
select jsonb_build_object('version', 1, 'tables', jsonb_build_object(
  'clients', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from public.clients t),
  'projects', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from public.projects t),
  'tags', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from public.tags t),
  'project_tags', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from public.project_tags t),
  'tasks', (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at desc), '[]') from public.tasks t),
  'checklist_items', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from public.checklist_items t),
  'task_tags', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from public.task_tags t),
  'documents', (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at desc), '[]') from public.documents t),
  'document_tags', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from public.document_tags t),
  'task_documents', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from public.task_documents t),
  'attachments', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from public.attachments t),
  'task_attachments', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from public.task_attachments t),
  'document_attachments', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from public.document_attachments t),
  'project_attachments', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from public.project_attachments t),
  'journal_entries', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from public.journal_entries t),
  'resources', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from public.resources t),
  'events', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from public.events t),
  'activity_logs', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from public.activity_logs t)
)) as body;
grant select on backup_payload to authenticated;
set local role authenticated;

select throws_ok($$select public.restore_workspace((select body from backup_payload))$$, '55000', null, 'Rechaza restaurar sobre datos existentes');

reset role;
delete from public.activity_logs;
delete from public.project_attachments;
delete from public.task_documents;
delete from public.checklist_items;
delete from public.resources;
delete from public.attachments;
delete from public.documents where parent_id is not null;
delete from public.documents;
delete from public.tasks where parent_id is not null;
delete from public.tasks;
delete from public.projects;
delete from public.clients;
set local role authenticated;

select is((select count(*) from public.tasks), 0::bigint, 'El espacio quedó vacío');
select lives_ok($$select public.restore_workspace((select body from backup_payload))$$, 'Restaura el respaldo');
select is((select count(*) from public.tasks), 2::bigint, 'Restaura la jerarquía de tareas con la hija en la papelera');
select is((select deleted_at is not null from public.tasks where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'), true, 'Conserva la papelera');
select is((select parent_id from public.documents where id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'), 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'::uuid, 'Conserva las páginas y sus identificadores');
select is((select count(*) from public.task_documents), 1::bigint, 'Restaura los enlaces');
select is((select upload_status from public.attachments), 'reserved', 'Deja los archivos listos para subir sus originales');
select is((select storage_path from public.attachments), 'users/11111111-1111-4111-8111-111111111111/' || (select id::text from public.attachments), 'Recalcula la ruta privada');
select is((select count(*) from public.activity_logs where action = 'created' and entity_type = 'task'), 2::bigint, 'No duplica la actividad generada por la restauración');
select throws_ok($$select public.restore_workspace('{"version":2,"tables":{}}')$$, '22023', null, 'Rechaza versiones desconocidas');

reset role;
select * from finish();
rollback;
