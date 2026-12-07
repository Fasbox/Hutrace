begin;
select plan(12);

insert into auth.users (id, aud, role, email, email_confirmed_at)
values ('11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated', 'owner@example.test', now()),
       ('22222222-2222-4222-8222-222222222222', 'authenticated', 'authenticated', 'other@example.test', now());
insert into private.authorized_owners (user_id) values ('11111111-1111-4111-8111-111111111111');

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
insert into public.projects (id, name) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Sitio'), ('a2a2a2a2-a2a2-4a2a-8a2a-a2a2a2a2a2a2', 'Archivado');

select lives_ok($$insert into public.finance_entries (project_id, kind, amount_minor, currency, occurred_on, description)
  values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'income', 150000000, 'COP', '2026-12-01', 'Anticipo')$$, 'Registra un ingreso');
select lives_ok($$insert into public.finance_entries (project_id, kind, amount_minor, currency, occurred_on, status)
  values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'expense', 2500, 'USD', '2026-12-02', 'pending')$$, 'Registra un gasto pendiente en otra moneda');
select throws_ok($$insert into public.finance_entries (project_id, kind, amount_minor, currency, occurred_on) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'income', 0, 'COP', '2026-12-01')$$, '23514', null, 'Rechaza importes que no son positivos');
select throws_ok($$insert into public.finance_entries (project_id, kind, amount_minor, currency, occurred_on) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'income', 100, 'cop', '2026-12-01')$$, '23514', null, 'Rechaza monedas mal formadas');
select throws_ok($$insert into public.finance_entries (project_id, kind, amount_minor, currency, occurred_on) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'refund', 100, 'COP', '2026-12-01')$$, '23514', null, 'Rechaza tipos desconocidos');
select lives_ok($$insert into public.project_rates (project_id, hourly_rate_minor, currency) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 8000000, 'COP')$$, 'Fija la tarifa por hora');
select throws_ok($$insert into public.project_rates (project_id, hourly_rate_minor, currency) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 1, 'COP')$$, '23505', null, 'Solo hay una tarifa por proyecto');
update public.projects set archived_at = now() where id = 'a2a2a2a2-a2a2-4a2a-8a2a-a2a2a2a2a2a2';
select throws_ok($$insert into public.finance_entries (project_id, kind, amount_minor, currency, occurred_on) values ('a2a2a2a2-a2a2-4a2a-8a2a-a2a2a2a2a2a2', 'income', 100, 'COP', '2026-12-01')$$, '23503', null, 'No registra dinero en proyectos archivados');
select throws_ok($$update public.finance_entries set user_id = '22222222-2222-4222-8222-222222222222'$$, '42501', null, 'No permite cambiar el propietario');
update public.finance_entries set deleted_at = now() where description = 'Anticipo';
select lives_ok($$select public.restore_trashed('finance', (select id from public.finance_entries where description = 'Anticipo'))$$, 'Restaura un movimiento de la papelera');
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
select is((select count(*) from public.finance_entries) + (select count(*) from public.project_rates), 0::bigint, 'Otra cuenta no ve las finanzas');
select throws_ok($$insert into public.finance_entries (project_id, kind, amount_minor, currency, occurred_on) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'income', 100, 'COP', '2026-12-01')$$, '42501', null, 'Otra cuenta no puede escribir');

reset role;
select * from finish();
rollback;
