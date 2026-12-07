begin;
select plan(5);

insert into auth.users (id, aud, role, email, email_confirmed_at) values
  ('11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated', 'uno@example.test', now()),
  ('22222222-2222-4222-8222-222222222222', 'authenticated', 'authenticated', 'dos@example.test', now()),
  ('33333333-3333-4333-8333-333333333333', 'authenticated', 'authenticated', 'tres@example.test', now());

select lives_ok($$insert into private.authorized_owners (user_id) values ('11111111-1111-4111-8111-111111111111'), ('22222222-2222-4222-8222-222222222222')$$, 'Admite más de un propietario');

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
insert into public.projects (id, name) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Del primero');
select is(public.is_authorized_owner(), true, 'El primero está autorizado');

select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
select is(public.is_authorized_owner(), true, 'El segundo está autorizado');
select is((select count(*) from public.projects), 0::bigint, 'El segundo no ve datos del primero');

select set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', true);
select is(public.is_authorized_owner(), false, 'Una cuenta no autorizada sigue sin acceso');

select * from finish();
rollback;
