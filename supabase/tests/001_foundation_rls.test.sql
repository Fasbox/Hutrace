begin;
select plan(20);

select ok((select relrowsecurity from pg_class where oid = 'public.clients'::regclass), 'RLS está activo en clients');
select ok((select relrowsecurity from pg_class where oid = 'public.projects'::regclass), 'RLS está activo en projects');
select ok((select relrowsecurity from pg_class where oid = 'public.tasks'::regclass), 'RLS está activo en tasks');
select ok((select relrowsecurity from pg_class where oid = 'public.documents'::regclass), 'RLS está activo en documents');
select ok((select relrowsecurity from pg_class where oid = 'public.attachments'::regclass), 'RLS está activo en attachments');
select ok((select relrowsecurity from pg_class where oid = 'storage.objects'::regclass), 'RLS está activo en storage.objects');
select is((select public from storage.buckets where id = 'private-files'), false, 'El bucket no es público');
select is((select file_size_limit from storage.buckets where id = 'private-files'), 20971520::bigint, 'El bucket limita archivos a 20 MiB');

insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('00000000-0000-0000-0000-000000000000', '11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated', 'owner@example.test', '', now(), '{"provider":"google","providers":["google"]}', '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', '22222222-2222-4222-8222-222222222222', 'authenticated', 'authenticated', 'other@example.test', '', now(), '{"provider":"google","providers":["google"]}', '{}', now(), now());

insert into private.authorized_owners (user_id) values ('11111111-1111-4111-8111-111111111111');
insert into public.clients (id, user_id, name) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111', 'Cliente privado');
insert into public.clients (id, user_id, name) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '22222222-2222-4222-8222-222222222222', 'Cliente de prueba');
insert into public.attachments (id, user_id, storage_path, original_name, display_name, mime_type, size_bytes, upload_status)
values ('ffffffff-ffff-4fff-8fff-ffffffffffff', '11111111-1111-4111-8111-111111111111', 'users/11111111-1111-4111-8111-111111111111/ffffffff-ffff-4fff-8fff-ffffffffffff', 'prueba.txt', 'prueba.txt', 'text/plain', 10, 'ready');
insert into storage.objects (bucket_id, name, owner_id) values ('private-files', 'users/11111111-1111-4111-8111-111111111111/ffffffff-ffff-4fff-8fff-ffffffffffff', '11111111-1111-4111-8111-111111111111');

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select is(public.is_authorized_owner(), true, 'El propietario es reconocido');
select is((select count(*) from public.clients), 1::bigint, 'El propietario puede leer sus datos');
select is((select count(*) from storage.objects where bucket_id = 'private-files'), 1::bigint, 'El propietario puede leer su objeto privado');
select lives_ok($$insert into public.clients (name) values ('Cliente nuevo')$$, 'El propietario puede crear clientes propios');
select throws_ok($$update public.clients set user_id = '22222222-2222-4222-8222-222222222222'$$, '42501', null, 'El cliente no puede cambiar de propietario');
select throws_ok($$insert into public.projects (name, client_id) values ('Proyecto de prueba', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')$$, '23503', null, 'El proyecto no puede vincularse a un cliente de otro propietario');

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select is(public.is_authorized_owner(), false, 'Otro usuario autenticado no está autorizado');
select is((select count(*) from public.clients), 0::bigint, 'Otro usuario no puede leer datos');
select is((select count(*) from storage.objects where bucket_id = 'private-files'), 0::bigint, 'Otro usuario no puede leer archivos');
select throws_ok($$insert into public.clients (name) values ('Cliente no autorizado')$$, '42501', null, 'Otro usuario autenticado no puede escribir datos');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('private-files', 'users/22222222-2222-4222-8222-222222222222/ffffffff-ffff-4fff-8fff-ffffffffffff')$$, '42501', null, 'Otro usuario autenticado no puede cargar objetos');

reset role;
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select throws_ok('select * from public.clients', '42501', null, 'Un usuario anónimo no puede leer datos');

select * from finish();
rollback;
