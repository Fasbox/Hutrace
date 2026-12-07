begin;

create table public.project_rates (
  project_id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  hourly_rate_minor bigint not null check (hourly_rate_minor between 0 and 999999999999),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  updated_at timestamptz not null default statement_timestamp(),
  constraint project_rates_project_owner_fk foreign key (project_id, user_id) references public.projects(id, user_id) on delete restrict
);

create table public.finance_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  project_id uuid not null,
  kind text not null check (kind in ('income', 'expense')),
  amount_minor bigint not null check (amount_minor between 1 and 999999999999),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  occurred_on date not null,
  status text not null default 'paid' check (status in ('pending', 'paid')),
  description text not null default '' check (char_length(description) <= 200),
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  deleted_at timestamptz,
  unique (id, user_id),
  constraint finance_project_owner_fk foreign key (project_id, user_id) references public.projects(id, user_id) on delete restrict
);
create index finance_entries_project_idx on public.finance_entries (project_id, occurred_on desc) where deleted_at is null;
create index finance_entries_user_idx on public.finance_entries (user_id, occurred_on desc) where deleted_at is null;

create function public.validate_finance_project()
returns trigger language plpgsql set search_path = '' as $$
begin
  if not exists (
    select 1 from public.projects p where p.id = new.project_id and p.user_id = new.user_id and p.deleted_at is null and p.archived_at is null
  ) then raise exception 'Project unavailable' using errcode = '23503'; end if;
  return new;
end;
$$;
create trigger finance_entries_validate before insert on public.finance_entries for each row execute function public.validate_finance_project();
create trigger project_rates_validate before insert on public.project_rates for each row execute function public.validate_finance_project();

create trigger finance_entries_set_updated_at before update on public.finance_entries for each row execute function public.set_updated_at();
create trigger finance_entries_prevent_owner_change before update on public.finance_entries for each row execute function public.prevent_user_id_change();
create trigger project_rates_set_updated_at before update on public.project_rates for each row execute function public.set_updated_at();
create trigger project_rates_prevent_owner_change before update on public.project_rates for each row execute function public.prevent_user_id_change();

alter table public.finance_entries enable row level security;
alter table public.project_rates enable row level security;
revoke all on public.finance_entries, public.project_rates from public, anon, authenticated;
grant select on public.finance_entries, public.project_rates to authenticated;
grant insert (project_id, kind, amount_minor, currency, occurred_on, status, description) on public.finance_entries to authenticated;
grant update (kind, amount_minor, currency, occurred_on, status, description, deleted_at) on public.finance_entries to authenticated;
grant insert (project_id, hourly_rate_minor, currency) on public.project_rates to authenticated;
grant update (hourly_rate_minor, currency) on public.project_rates to authenticated;

create policy finance_entries_owner_select on public.finance_entries for select to authenticated
  using (user_id = (select auth.uid()) and (select public.is_authorized_owner()));
create policy finance_entries_owner_insert on public.finance_entries for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.is_authorized_owner()));
create policy finance_entries_owner_update on public.finance_entries for update to authenticated
  using (user_id = (select auth.uid()) and (select public.is_authorized_owner()))
  with check (user_id = (select auth.uid()) and (select public.is_authorized_owner()));
create policy project_rates_owner_select on public.project_rates for select to authenticated
  using (user_id = (select auth.uid()) and (select public.is_authorized_owner()));
create policy project_rates_owner_insert on public.project_rates for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.is_authorized_owner()));
create policy project_rates_owner_update on public.project_rates for update to authenticated
  using (user_id = (select auth.uid()) and (select public.is_authorized_owner()))
  with check (user_id = (select auth.uid()) and (select public.is_authorized_owner()));

commit;
