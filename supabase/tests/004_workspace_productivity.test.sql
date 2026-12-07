begin;
select plan(15);

insert into auth.users (id, aud, role, email, email_confirmed_at)
values ('11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated', 'owner@example.test', now()),
       ('22222222-2222-4222-8222-222222222222', 'authenticated', 'authenticated', 'other@example.test', now());
insert into private.authorized_owners (user_id) values ('11111111-1111-4111-8111-111111111111');

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
insert into public.projects (id, name) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Demostración');
insert into public.documents (id, title, document_type) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Revisión de diseño', 'note');
select lives_ok($$select public.save_document_revision('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 1,
  '[{"type":"paragraph","content":[{"type":"text","text":"Validar composición"}]}]')$$, 'Las notas usan revisiones');
select is((select count(*) from public.search_workspace('composicion')), 1::bigint, 'Busca el contenido con o sin acentos');
select is((select kind from public.search_workspace('revis', 'note')), 'note', 'Encuentra prefijos y devuelve el tipo correcto');
select lives_ok($$select public.convert_note('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', true)$$, 'Convierte la nota en tarea');
select is((select count(*) from public.task_documents), 1::bigint, 'Conserva la referencia a la nota');
select is(public.convert_note('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', false),
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'::uuid, 'Convierte a documento sin perder el identificador');
select is((select plain_text from public.documents where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'), 'Validar composición', 'Conserva el contenido del documento');
insert into public.journal_entries (title, entry_type, project_id) values (
  'Aprobar diseño', 'commitment', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
);
select set_config('test.entry', (select id::text from public.journal_entries where title = 'Aprobar diseño'), true);
select lives_ok($$select public.commitment_to_task(current_setting('test.entry')::uuid)$$, 'Convierte un compromiso');
select is((select count(*) from public.tasks where title = 'Aprobar diseño'), 1::bigint, 'La conversión crea una sola tarea');
select ok((select count(*) > 0 from public.activity_logs where entity_type = 'journal' and summary = '' and metadata = '{}'), 'Registra la actividad sin copiar contenido');
select throws_ok($$insert into public.resources (project_id, name, url, category) values (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Recurso', 'https://secret@example.test', 'reference')$$, '23514', null, 'Rechaza credenciales en recursos');
update public.projects set archived_at = now() where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
select is((select count(*) from public.search_workspace('demostracion')), 0::bigint, 'Oculta los archivados por defecto');
select is((select count(*) from public.search_workspace('demostracion', null, true)), 1::bigint, 'Permite consultar archivados');
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
select is((select count(*) from public.search_workspace('demostracion', null, true)), 0::bigint, 'No devuelve datos de otra cuenta');
select throws_ok($$select public.commitment_to_task(current_setting('test.entry')::uuid)$$, '42501', null, 'Protege la conversión de compromisos');
reset role;
select * from finish();
rollback;
