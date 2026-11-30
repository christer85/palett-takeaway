-- Palett Backoffice · kjerne: organisasjoner, steder, brukere, tilgang, åpningstider, innstillinger
-- Beløp lagres i øre (integer). Prosentsatser i basispunkter (1500 = 15 %). Tidspunkter som timestamptz.

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

-- Tilgangsnivåer: Full tilgang, Leder, Ansatt
create type public.access_role as enum ('full', 'leader', 'employee');

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Organisasjon (selskapet) ------------------------------------------------
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  org_number text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Steder ------------------------------------------------------------------
create table public.locations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null,
  slug text not null unique,
  short_name text not null default 'P' check (char_length(short_name) between 1 and 3),
  street text,
  postal_code text,
  city text,
  phone text,
  email text,
  web_url text,
  logo_url text,
  timezone text not null default 'Europe/Oslo',
  reservations_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index locations_organization_id_idx on public.locations (organization_id);

-- Åpningstider per ukedag (ISO: 1 = mandag … 7 = søndag) ------------------
create table public.opening_hours (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  weekday smallint not null check (weekday between 1 and 7),
  is_closed boolean not null default false,
  opens_at time,
  closes_at time,
  updated_at timestamptz not null default now(),
  unique (location_id, weekday),
  check (is_closed or (opens_at is not null and closes_at is not null))
);

-- Brukere (speiler auth.users) --------------------------------------------
create table public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  phone text,
  name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index users_phone_idx on public.users (phone);

-- Tilgang: én rad per bruker og sted. Kan opprettes på telefonnummer før brukeren har logget inn;
-- user_id fylles da ut automatisk ved første innlogging.
create table public.user_access (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  user_id uuid references public.users (id) on delete cascade,
  phone text not null check (phone ~ '^[1-9][0-9]{7,14}$'),
  role public.access_role not null default 'employee',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (location_id, phone)
);
create index user_access_user_id_idx on public.user_access (user_id, location_id);

-- Ny eller endret bruker i auth.users → public.users + koble ventende tilganger på telefonnummer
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
  end if;
  return new;
end;
$$;
revoke execute on function private.handle_auth_user() from public, anon, authenticated;

create trigger on_auth_user_changed
  after insert or update of phone on auth.users
  for each row execute function private.handle_auth_user();

-- Innstillinger per sted ---------------------------------------------------
create type public.tip_distribution as enum ('hours', 'equal');

create table public.settings (
  location_id uuid primary key references public.locations (id) on delete cascade,
  company_name text,
  org_number text,
  -- Betaling
  pay_in_store boolean not null default true,
  pay_online boolean not null default false,
  pay_invoice boolean not null default false,
  invoice_reminder_enabled boolean not null default true,
  invoice_reminder_days integer not null default 14 check (invoice_reminder_days between 1 and 90),
  online_payment_status text not null default 'not_connected', -- plassholder til betalingsleverandør kobles på
  -- Vaktplan og lønn
  tip_distribution public.tip_distribution not null default 'hours',
  labor_pct_target_bp integer not null default 3000 check (labor_pct_target_bp between 0 and 10000),
  weekly_labor_budget_ore bigint not null default 0 check (weekly_labor_budget_ore >= 0),
  punch_rounding_minutes integer not null default 0,
  -- AI-assistent
  ai_enabled boolean not null default false,
  ai_instructions text,
  updated_at timestamptz not null default now()
);

-- Tilbakemeldinger fra «Send tilbakemelding» -------------------------------
create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  location_id uuid references public.locations (id) on delete set null,
  user_id uuid not null default auth.uid() references public.users (id) on delete cascade,
  message text not null check (char_length(message) between 1 and 5000),
  page text,
  created_at timestamptz not null default now()
);
create index feedback_location_id_idx on public.feedback (location_id);
create index feedback_user_id_idx on public.feedback (user_id);

-- updated_at-triggere
create trigger set_updated_at before update on public.organizations for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.locations for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.opening_hours for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.users for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.user_access for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.settings for each row execute function private.set_updated_at();

-- Hjelpefunksjoner for RLS -------------------------------------------------
-- Kjører som definer for å unngå rekursjon i RLS på user_access. Sjekker alltid auth.uid().
create or replace function private.has_location_access(loc uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_access ua
     where ua.location_id = loc
       and ua.user_id = (select auth.uid())
  );
$$;

create or replace function private.has_location_role(loc uuid, roles public.access_role[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_access ua
     where ua.location_id = loc
       and ua.user_id = (select auth.uid())
       and ua.role = any (roles)
  );
$$;

create or replace function private.shares_location_with(other_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.user_access mine
      join public.user_access theirs on theirs.location_id = mine.location_id
     where mine.user_id = (select auth.uid())
       and theirs.user_id = other_user
  );
$$;

revoke execute on function private.has_location_access(uuid) from public, anon;
revoke execute on function private.has_location_role(uuid, public.access_role[]) from public, anon;
revoke execute on function private.shares_location_with(uuid) from public, anon;
grant execute on function private.has_location_access(uuid) to authenticated;
grant execute on function private.has_location_role(uuid, public.access_role[]) to authenticated;
grant execute on function private.shares_location_with(uuid) to authenticated;
