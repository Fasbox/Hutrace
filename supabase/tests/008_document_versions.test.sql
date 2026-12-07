begin;
select plan(11);

insert into auth.users (id, aud, role, email, email_confirmed_at)
values ('11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated', 'owner@example.test', now()),
       ('22222222-2222-4222-8222-222222222222', 'authenticated', 'authenticated', 'other@example.test', now());
insert into private.authorized_owners (user_id) values ('11111111-1111-4111-8111-111111111111');

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
insert into public.documents (id, title) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Propuesta');

select lives_ok($$select public.save_document_revision('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 1, '[{"type":"paragraph","content":[{"type":"text","text":"Primera"}]}]')$$, 'Guarda la primera revisión');
select is((select count(*) from public.document_versions), 0::bigint, 'No guarda versiones del documento vacío');
select lives_ok($$select public.save_document_revision('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 2, '[{"type":"paragraph","content":[{"type":"text","text":"Segunda"}]}]')$$, 'Guarda la segunda revisión');
select is((select plain_text from public.document_versions), 'Primera', 'Conserva el estado anterior');
select lives_ok($$select public.save_document_revision('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 3, '[{"type":"paragraph","content":[{"type":"text","text":"Tercera"}]}]')$$, 'Guarda la tercera revisión');
select is((select count(*) from public.document_versions), 1::bigint, 'No acumula versiones dentro de 10 minutos');
select is((select (public.restore_document_version((select id from public.document_versions))).plain_text), 'Primera', 'Restaura una versión anterior');
select is((select count(*) from public.document_versions), 2::bigint, 'Guarda el estado previo a la restauración');
select throws_ok($$update public.document_versions set title = 'x'$$, '42501', null, 'Las versiones no se editan');
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
select is((select count(*) from public.document_versions), 0::bigint, 'Otra cuenta no ve versiones');
reset role;
select is((select count(*) from public.document_versions where document_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'), 2::bigint, 'Las versiones existen en la base');

select * from finish();
rollback;
