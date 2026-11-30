-- Fase 7 · Vaktplan: avdelinger, grupper, funksjoner, tilgjengelighet, timelister, lønnsarter,
-- lønnseksport, feriesaldo, maler, nyheter og push-abonnement.

-- Avdelinger og ledere ----------------------------------------------------------
create table public.departments (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  name text not null,
  color text not null default '#1d6b4f',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (location_id, name)
);

-- Leder for en avdeling (brukeren må også ha rollen Leder eller Full tilgang i user_access)
create table public.department_leaders (
  department_id uuid not null references public.departments (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  location_id uuid not null references public.locations (id) on delete cascade,
  primary key (department_id, user_id)
);
create index department_leaders_user_idx on public.department_leaders (user_id);
create index department_leaders_location_idx on public.department_leaders (location_id);

create table public.employee_departments (
  employee_id uuid not null references public.employees (id) on delete cascade,
  department_id uuid not null references public.departments (id) on delete cascade,
  location_id uuid not null references public.locations (id) on delete cascade,
  is_primary boolean not null default false,
  primary key (employee_id, department_id)
);
create index employee_departments_department_idx on public.employee_departments (department_id);
create index employee_departments_location_idx on public.employee_departments (location_id);

-- Grupper (f.eks. «Produksjonsmedarbeider», «Ekstrahjelp») ----------------------------
create table public.employee_groups (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  name text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (location_id, name)
);

create table public.employee_group_members (
  employee_id uuid not null references public.employees (id) on delete cascade,
  group_id uuid not null references public.employee_groups (id) on delete cascade,
  location_id uuid not null references public.locations (id) on delete cascade,
  primary key (employee_id, group_id)
);
create index employee_group_members_group_idx on public.employee_group_members (group_id);
create index employee_group_members_location_idx on public.employee_group_members (location_id);

-- Funksjoner den ansatte kan ha (staff_roles: Kokk, Kasse, Sjåfør, Skiftleder)
create table public.employee_roles (
  employee_id uuid not null references public.employees (id) on delete cascade,
  staff_role_id uuid not null references public.staff_roles (id) on delete cascade,
  location_id uuid not null references public.locations (id) on delete cascade,
  primary key (employee_id, staff_role_id)
);
create index employee_roles_role_idx on public.employee_roles (staff_role_id);
create index employee_roles_location_idx on public.employee_roles (location_id);

-- Utvidelser av eksisterende tabeller ------------------------------------------------
alter table public.employees add column tripletex_no text;
create unique index employees_tripletex_no_idx on public.employees (location_id, tripletex_no) where tripletex_no is not null;

alter table public.shifts add column department_id uuid references public.departments (id) on delete set null;
create index shifts_department_starts_idx on public.shifts (department_id, starts_at);

alter table public.staff_roles add column tripletex_wage_code text;

alter table public.absences add column days numeric(4,1);

alter table public.settings
  add column break_threshold_minutes integer not null default 330,   -- vakt over 5,5 t …
  add column auto_break_minutes integer not null default 30,         -- … gir 30 min ubetalt pause
  add column max_daily_minutes integer not null default 540,         -- AML: 9 t per dag
  add column max_weekly_minutes integer not null default 2400,       -- AML: 40 t per uke
  add column min_daily_rest_minutes integer not null default 660,    -- AML: 11 t døgnhvile
  add column min_weekly_rest_minutes integer not null default 2100,  -- AML: 35 t ukehvile
  add column tripletex_status text not null default 'not_connected';

-- Tilgjengelighet (den ansatte melder seg utilgjengelig) --------------------------------
create table public.availability (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  employee_id uuid not null references public.employees (id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index availability_employee_idx on public.availability (employee_id, starts_at);
create index availability_location_idx on public.availability (location_id, starts_at);

-- Timelister ------------------------------------------------------------------
create type public.timesheet_status as enum ('pending', 'approved', 'transferred');

create table public.payroll_exports (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  period_from date not null,
  period_to date not null,
  kind text not null check (kind in ('csv', 'tripletex')),
  status text not null default 'done' check (status in ('sending', 'done', 'failed')),
  line_count integer not null default 0,
  total_minutes integer not null default 0,
  error text,
  response jsonb,
  created_by uuid default auth.uid() references public.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index payroll_exports_location_idx on public.payroll_exports (location_id, created_at desc);
create index payroll_exports_created_by_idx on public.payroll_exports (created_by);

create table public.timesheet_entries (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  employee_id uuid not null references public.employees (id) on delete cascade,
  shift_id uuid references public.shifts (id) on delete set null,
  punch_id uuid references public.punches (id) on delete cascade,
  department_id uuid references public.departments (id) on delete set null,
  staff_role_id uuid references public.staff_roles (id) on delete set null,
  work_date date not null,
  planned_start timestamptz,
  planned_end timestamptz,
  punched_in timestamptz,
  punched_out timestamptz,
  unpaid_break_minutes integer not null default 0 check (unpaid_break_minutes >= 0),
  paid_minutes integer not null default 0 check (paid_minutes >= 0),
  status public.timesheet_status not null default 'pending',
  approved_by uuid references public.users (id) on delete set null,
  approved_at timestamptz,
  export_id uuid references public.payroll_exports (id) on delete set null,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index timesheet_entries_punch_idx on public.timesheet_entries (punch_id) where punch_id is not null;
create unique index timesheet_entries_shift_only_idx on public.timesheet_entries (shift_id) where punch_id is null and shift_id is not null;
create index timesheet_entries_location_date_idx on public.timesheet_entries (location_id, work_date);
create index timesheet_entries_employee_idx on public.timesheet_entries (employee_id, work_date);
create index timesheet_entries_shift_idx on public.timesheet_entries (shift_id);
create index timesheet_entries_department_idx on public.timesheet_entries (department_id);
create index timesheet_entries_role_idx on public.timesheet_entries (staff_role_id);
create index timesheet_entries_approved_by_idx on public.timesheet_entries (approved_by);
create index timesheet_entries_export_idx on public.timesheet_entries (export_id);

-- Lønnsarter koblet til Tripletex (grunnlønn per funksjon og tillegg på tid/ukedag)
create type public.wage_kind as enum ('base', 'supplement');

create table public.wage_types (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  name text not null,
  kind public.wage_kind not null default 'base',
  tripletex_code text not null,              -- lønnsartnummer i Tripletex
  tripletex_activity_id text,                -- aktivitet for timeføring via API
  staff_role_id uuid references public.staff_roles (id) on delete set null, -- null = gjelder alle funksjoner
  weekdays smallint[] not null default '{1,2,3,4,5,6,7}',
  from_time time,                            -- tillegg: gjelder fra … til …
  to_time time,
  rate_ore integer,                          -- null = den ansattes timelønn (grunnlønn) / fast tillegg per time
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index wage_types_location_idx on public.wage_types (location_id);
create index wage_types_role_idx on public.wage_types (staff_role_id);

-- Ferie og saldo ------------------------------------------------------------------
create table public.vacation_balances (
  employee_id uuid not null references public.employees (id) on delete cascade,
  year integer not null,
  location_id uuid not null references public.locations (id) on delete cascade,
  entitled_days numeric(4,1) not null default 25,
  carried_over_days numeric(4,1) not null default 0,
  primary key (employee_id, year)
);
create index vacation_balances_location_idx on public.vacation_balances (location_id);

-- Ukemaler -------------------------------------------------------------------------
create table public.schedule_templates (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  department_id uuid references public.departments (id) on delete set null,
  name text not null,
  shifts jsonb not null default '[]'::jsonb,  -- [{ weekday, start, end, break_minutes, staff_role_id, employee_id, department_id }]
  created_by uuid default auth.uid() references public.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index schedule_templates_location_idx on public.schedule_templates (location_id);
create index schedule_templates_department_idx on public.schedule_templates (department_id);
create index schedule_templates_created_by_idx on public.schedule_templates (created_by);

-- Nyheter --------------------------------------------------------------------------
create table public.news_posts (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  department_id uuid references public.departments (id) on delete cascade, -- null = alle
  title text not null,
  body text not null,
  is_pinned boolean not null default false,
  author_id uuid default auth.uid() references public.users (id) on delete set null,
  published_at timestamptz not null default now()
);
create index news_posts_location_idx on public.news_posts (location_id, published_at desc);
create index news_posts_department_idx on public.news_posts (department_id);
create index news_posts_author_idx on public.news_posts (author_id);

-- Push-varsler (Web Push) -------------------------------------------------------------
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.users (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

create trigger set_updated_at before update on public.departments for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.timesheet_entries for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.wage_types for each row execute function private.set_updated_at();

-- Ansatte kobles til innlogging via telefonnummer (i tillegg til tilgang)
create or replace function private.handle_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.users (id, phone)
  values (new.id, new.phone)
  on conflict (id) do update set phone = excluded.phone, updated_at = now();

  if new.phone is not null then
    update public.user_access
       set user_id = new.id, updated_at = now()
     where phone = new.phone
       and (user_id is null or user_id <> new.id);
    update public.employees
       set user_id = new.id, updated_at = now()
     where phone = new.phone
       and user_id is null;
  end if;
  return new;
end;
$$;
