-- Vaktplan pakke 4 + sykelønn
--   Helligdagstillegg: lønnsart 2004 (+40 % av timelønn for timer på rød dag) og 2013 (fri med lønn på rød dag
--   når den ansatte ellers ville jobbet). Sykepenger i arbeidsgiverperioden og omsorgspenger (sykt barn).
--   Beregnede linjer legges i pay_extras som forslag; leder godkjenner før lønnseksport.

-- Innstillinger per sted (lønnsartnummer og regler) ---------------------------------------
alter table public.settings
  add column holiday_wage_code text not null default '2004',
  add column holiday_pct_bp integer not null default 4000 check (holiday_pct_bp between 0 and 20000),
  add column holiday_off_wage_code text not null default '2013',
  add column sick_wage_code text,          -- sykepenger i arbeidsgiverperioden (fra Cecilie)
  add column child_sick_wage_code text,    -- omsorgspenger / sykt barn (fra Cecilie)
  add column sick_employer_days integer not null default 16 check (sick_employer_days between 0 and 60),
  add column child_sick_employer_days integer not null default 10 check (child_sick_employer_days between 0 and 60),
  add column egenmelding_max_days integer not null default 3 check (egenmelding_max_days between 1 and 30),
  add column egenmelding_max_times integer not null default 4 check (egenmelding_max_times between 1 and 20),
  add column grunnbelop_ore integer not null default 13016000 check (grunnbelop_ore > 0);

-- Egenmelding eller sykmelding (bare for kind = 'sick')
alter table public.absences add column sick_note text check (sick_note in ('egenmelding', 'sykmelding'));

-- Beregnede lønnslinjer som ikke kommer fra stempling --------------------------------------
create table public.pay_extras (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  employee_id uuid not null references public.employees (id) on delete cascade,
  kind text not null check (kind in ('helligdag_fri', 'sykepenger', 'omsorgspenger')),
  pay_date date not null,
  minutes integer check (minutes is null or minutes >= 0),      -- timer (helligdag_fri)
  days numeric(4,1) check (days is null or days >= 0),          -- dager (sykepenger/omsorgspenger)
  rate_ore integer not null default 0 check (rate_ore >= 0),    -- sats per time eller dag
  amount_ore integer not null default 0 check (amount_ore >= 0),
  basis text check (char_length(basis) <= 500),                 -- forklaring av beregningen
  absence_id uuid references public.absences (id) on delete set null,
  status text not null default 'forslag' check (status in ('forslag', 'godkjent', 'avvist', 'overfort')),
  decided_by uuid references public.users (id) on delete set null,
  decided_at timestamptz,
  export_id uuid references public.payroll_exports (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (employee_id, kind, pay_date)
);
create index pay_extras_location_date_idx on public.pay_extras (location_id, pay_date);
create index pay_extras_absence_idx on public.pay_extras (absence_id);
create index pay_extras_decided_by_idx on public.pay_extras (decided_by);
create index pay_extras_export_idx on public.pay_extras (export_id);
create trigger set_updated_at before update on public.pay_extras for each row execute function private.set_updated_at();

alter table public.pay_extras enable row level security;
-- Lønnsdata: bare ledere og full tilgang (som contracts)
create policy "Ledere leser og endrer" on public.pay_extras for all to authenticated
  using ((select private.has_location_role(location_id, '{full,leader}')))
  with check ((select private.has_location_role(location_id, '{full,leader}')));
grant select, insert, update, delete on public.pay_extras to authenticated;
