-- Palett Backoffice · vaktplan: roller, medarbeidere, avtaler, vakter, stemplinger, fravær, søknader, lønnsperioder, avvik

create table public.staff_roles (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  name text not null,                   -- Kokk, Kasse, Sjåfør, Skiftleder
  color text not null default '#1d6b4f',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (location_id, name)
);

create table public.employees (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  user_id uuid references public.users (id) on delete set null,   -- satt når medarbeideren har innlogging
  first_name text not null,
  last_name text not null,
  phone text,
  email text,
  is_active boolean not null default true,
  started_on date,
  ended_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index employees_location_id_idx on public.employees (location_id, is_active);
create index employees_user_id_idx on public.employees (user_id);

create type public.employment_type as enum ('fixed', 'hourly');

create table public.contract_templates (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  name text not null,
  staff_role_id uuid references public.staff_roles (id) on delete set null,
  employment_type public.employment_type not null default 'hourly',
  position_pct integer not null default 0 check (position_pct between 0 and 100),
  hourly_wage_ore integer not null check (hourly_wage_ore >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index contract_templates_location_id_idx on public.contract_templates (location_id);
create index contract_templates_role_idx on public.contract_templates (staff_role_id);

-- Én person, én avtale (gjeldende avtale har valid_to = null)
create table public.contracts (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  employee_id uuid not null references public.employees (id) on delete cascade,
  staff_role_id uuid references public.staff_roles (id) on delete set null,
  employment_type public.employment_type not null default 'hourly',
  position_pct integer not null default 0 check (position_pct between 0 and 100),
  hourly_wage_ore integer not null check (hourly_wage_ore >= 0),
  valid_from date not null,
  valid_to date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (valid_to is null or valid_to >= valid_from)
);
create unique index contracts_one_current_idx on public.contracts (employee_id) where valid_to is null;
create index contracts_location_id_idx on public.contracts (location_id);
create index contracts_role_idx on public.contracts (staff_role_id);

create table public.shift_templates (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  name text not null,
  staff_role_id uuid references public.staff_roles (id) on delete set null,
  starts_time time not null,
  ends_time time not null,
  break_minutes integer not null default 0 check (break_minutes >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index shift_templates_location_id_idx on public.shift_templates (location_id);
create index shift_templates_role_idx on public.shift_templates (staff_role_id);

-- employee_id = null betyr ledig vakt
create table public.shifts (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  employee_id uuid references public.employees (id) on delete set null,
  staff_role_id uuid references public.staff_roles (id) on delete set null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  break_minutes integer not null default 0 check (break_minutes >= 0),
  note text,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index shifts_location_starts_idx on public.shifts (location_id, starts_at);
create index shifts_employee_starts_idx on public.shifts (employee_id, starts_at);
create index shifts_role_idx on public.shifts (staff_role_id);

create type public.approval_status as enum ('pending', 'approved', 'rejected');

create table public.punches (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  employee_id uuid not null references public.employees (id) on delete cascade,
  shift_id uuid references public.shifts (id) on delete set null,
  punched_in_at timestamptz not null,
  punched_out_at timestamptz,          -- null = stemplet inn nå
  break_minutes integer not null default 0 check (break_minutes >= 0),
  status public.approval_status not null default 'pending',
  approved_by uuid references public.users (id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (punched_out_at is null or punched_out_at > punched_in_at)
);
create index punches_location_in_idx on public.punches (location_id, punched_in_at);
create index punches_employee_in_idx on public.punches (employee_id, punched_in_at);
create index punches_shift_id_idx on public.punches (shift_id);
create index punches_approved_by_idx on public.punches (approved_by);

create type public.absence_kind as enum ('vacation', 'sick', 'child_sick', 'leave', 'other');

create table public.absences (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  employee_id uuid not null references public.employees (id) on delete cascade,
  kind public.absence_kind not null,
  starts_on date not null,
  ends_on date not null,
  note text,
  status public.approval_status not null default 'approved',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_on >= starts_on)
);
create index absences_location_dates_idx on public.absences (location_id, starts_on, ends_on);
create index absences_employee_id_idx on public.absences (employee_id);

-- Innboks «Til avgjørelse»
create type public.request_kind as enum ('time_off', 'shift_swap', 'timesheet_fix', 'contract');

create table public.requests (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  employee_id uuid not null references public.employees (id) on delete cascade,
  kind public.request_kind not null,
  status public.approval_status not null default 'pending',
  message text,
  shift_id uuid references public.shifts (id) on delete set null,
  target_employee_id uuid references public.employees (id) on delete set null,  -- vaktbytte med
  punch_id uuid references public.punches (id) on delete set null,
  starts_on date,
  ends_on date,
  payload jsonb not null default '{}'::jsonb,
  decided_by uuid references public.users (id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index requests_location_status_idx on public.requests (location_id, status, created_at desc);
create index requests_employee_id_idx on public.requests (employee_id);
create index requests_target_employee_id_idx on public.requests (target_employee_id);
create index requests_shift_id_idx on public.requests (shift_id);
create index requests_punch_id_idx on public.requests (punch_id);
create index requests_decided_by_idx on public.requests (decided_by);

-- Lønnsperioder: 1.–15. og 16.–månedsslutt
create type public.pay_period_status as enum ('in_progress', 'needs_lock', 'locked');

create table public.pay_periods (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  starts_on date not null,
  ends_on date not null,
  status public.pay_period_status not null default 'in_progress',
  locked_by uuid references public.users (id) on delete set null,
  locked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (location_id, starts_on),
  check (ends_on >= starts_on)
);
create index pay_periods_locked_by_idx on public.pay_periods (locked_by);

create type public.deviation_kind as enum ('late_in', 'early_out', 'missing_out', 'overtime', 'no_shift', 'long_break');

create table public.deviations (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  employee_id uuid not null references public.employees (id) on delete cascade,
  punch_id uuid references public.punches (id) on delete cascade,
  shift_id uuid references public.shifts (id) on delete set null,
  kind public.deviation_kind not null,
  minutes integer not null default 0,
  is_resolved boolean not null default false,
  resolved_by uuid references public.users (id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index deviations_location_open_idx on public.deviations (location_id) where not is_resolved;
create index deviations_employee_id_idx on public.deviations (employee_id);
create index deviations_punch_id_idx on public.deviations (punch_id);
create index deviations_shift_id_idx on public.deviations (shift_id);
create index deviations_resolved_by_idx on public.deviations (resolved_by);

create trigger set_updated_at before update on public.staff_roles for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.employees for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.contract_templates for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.contracts for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.shift_templates for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.shifts for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.punches for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.absences for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.requests for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.pay_periods for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.deviations for each row execute function private.set_updated_at();
