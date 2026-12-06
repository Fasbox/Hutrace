begin;
select plan(26);

insert into auth.users (id, aud, role, email, email_confirmed_at)
values ('11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated', 'owner@example.test', now()),
       ('22222222-2222-4222-8222-222222222222', 'authenticated', 'authenticated', 'other@example.test', now());
insert into private.authorized_owners (user_id) values ('11111111-1111-4111-8111-111111111111');
create temp table test_file (id uuid, storage_path text);
grant select, insert on test_file to authenticated;

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
insert into public.projects (id, name) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Proyecto de prueba');
insert into public.documents (id, title) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Raíz');
insert into public.documents (id, parent_id, title) values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Subpágina');
select throws_ok($$select public.move_document('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', null, 'cccccccc-cccc-4ccc-8ccc-cccccccccccc')$$, '23514', null, 'No permite ciclos de páginas');
select lives_ok($$select public.move_document('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', null)$$, 'Mueve una rama de páginas a un proyecto');
select is((select project_id from public.documents where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'), 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid, 'La subpágina conserva la relación de proyecto');
select is((public.save_document_revision('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 1,
  '[{"type":"paragraph","content":[{"type":"text","text":"Texto de prueba","styles":{"bold":true}}]}]')).revision, 2::bigint, 'Guarda la revisión esperada');
select is((select plain_text from public.documents where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'), 'Texto de prueba', 'Extrae el texto una sola vez');
select throws_ok($$select public.save_document_revision('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 1, '[]')$$, '40001', null, 'Rechaza una revisión obsoleta');
select throws_ok($$update public.documents set content = '[]'$$, '42501', null, 'Los bloques solo se actualizan mediante revisiones');
select throws_ok($$insert into public.documents (title, content) values ('Copia', '[]')$$, '42501', null, 'Un documento nuevo empieza con contenido vacío');
select throws_ok($$select public.save_document_revision('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 2, '[{"type":"image","props":{"url":"https://example.test/file.png"}}]')$$, '23514', null, 'Rechaza referencias de archivo externas');
select throws_ok($$select public.reserve_attachment('image.svg', 'image/svg+xml', 10)$$, '23514', null, 'Rechaza SVG');
select throws_ok($$select public.reserve_attachment('image.png', 'image/jpeg', 10)$$, '23514', null, 'Comprueba extensión y tipo');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('private-files','users/11111111-1111-4111-8111-111111111111/dddddddd-dddd-4ddd-8ddd-dddddddddddd')$$, '42501', null, 'Storage exige una reserva');
insert into test_file
select id, storage_path from public.reserve_attachment('manual.pdf', 'application/pdf', 19, repeat('a', 64), 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
select is(public.attachment_usage(), 19::bigint, 'Cuenta el tamaño reservado');
insert into storage.objects (bucket_id, name, metadata)
select 'private-files', storage_path, '{"size":19,"mimetype":"application/pdf"}' from test_file;
select is((select (public.finish_attachment(id)).upload_status from test_file), 'ready', 'Confirma la carga leyendo metadatos reales');
select is(public.attachment_usage(), 19::bigint, 'No contabiliza el objeto y la reserva dos veces');
select is((public.reserve_attachment('manual.pdf','application/pdf',19,repeat('a',64))).id, (select id from test_file), 'Reutiliza un archivo idéntico');
select is((public.save_document_revision('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 2,
  jsonb_build_array(jsonb_build_object('type','file','props',jsonb_build_object('url','hutrace-file:' || (select id from test_file)::text))))).revision, 3::bigint, 'Guarda la referencia persistente de un adjunto');
select is((select count(*) from public.document_attachments where embedded), 1::bigint, 'Crea la relación desde el bloque');
select is((select count(*) from public.project_file_collection), 1::bigint, 'La biblioteca de proyecto muestra un archivo compartido una sola vez');
select is((select count(*) from storage.objects where bucket_id = 'private-files'), 1::bigint, 'El propietario puede leer el objeto confirmado');
select lives_ok($$select public.set_document_trash('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', true)$$, 'Envía la rama a la papelera');
select lives_ok($$select public.set_document_trash('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', false)$$, 'Restaura la rama');
select is((select count(*) from public.documents where deleted_at is null), 2::bigint, 'Recupera también la subpágina');

select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
select is((select count(*) from storage.objects where bucket_id = 'private-files'), 0::bigint, 'Otra cuenta no puede leer objetos');
select is((select count(*) from public.project_file_collection), 0::bigint, 'Otra cuenta no puede leer la biblioteca de proyecto');
select throws_ok($$select public.attachment_usage()$$, '42501', null, 'Otra cuenta no puede consultar el uso');
reset role;
select * from finish();
rollback;
