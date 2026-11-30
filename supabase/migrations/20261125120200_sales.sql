-- Palett Backoffice · salg: kunder, ordrer, ordrelinjer, hendelser, bonus, rabatter, kanaler, kasser

create type public.sales_channel as enum ('pos', 'kiosk', 'web', 'wolt', 'foodora', 'invoice');
create type public.delivery_type as enum ('pickup', 'delivery', 'eat_in');
create type public.order_status as enum ('new', 'in_progress', 'ready', 'completed', 'cancelled');
create type public.payment_status as enum ('unpaid', 'paid', 'refunded');
create type public.customer_platform as enum ('ios', 'android', 'web', 'pos');

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  phone text,
  name text,
  email text,
  platform public.customer_platform not null default 'web',
  reward_balance_ore integer not null default 0 check (reward_balance_ore >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (location_id, phone)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  order_number bigint generated always as identity (start with 1001) unique,
  channel public.sales_channel not null,
  delivery_type public.delivery_type not null default 'pickup',
  status public.order_status not null default 'new',
  customer_id uuid references public.customers (id) on delete set null,
  customer_name text,
  customer_phone text,
  delivery_address text,
  note text,
  requested_at timestamptz,          -- ønsket tid
  accepted_at timestamptz,           -- startet på kjøkkenet
  ready_at timestamptz,
  completed_at timestamptz,          -- hentet eller levert
  cancelled_at timestamptz,
  driver_name text,                  -- henting (sjåfør)
  driver_pickup_at timestamptz,
  tracking_url text,
  subtotal_ore integer not null default 0 check (subtotal_ore >= 0),
  discount_ore integer not null default 0 check (discount_ore >= 0),
  delivery_fee_ore integer not null default 0 check (delivery_fee_ore >= 0),
  vat_ore integer not null default 0 check (vat_ore >= 0),
  tip_ore integer not null default 0 check (tip_ore >= 0),
  total_ore integer not null default 0 check (total_ore >= 0), -- inkl. mva., uten tips
  payment_status public.payment_status not null default 'unpaid',
  payment_method text,               -- card, vipps, cash, invoice, platform
  needs_follow_up boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_location_created_idx on public.orders (location_id, created_at desc);
create index orders_location_active_idx on public.orders (location_id, status) where status in ('new', 'in_progress', 'ready');
create index orders_location_follow_up_idx on public.orders (location_id) where needs_follow_up;
create index orders_customer_id_idx on public.orders (customer_id);
create index orders_customer_phone_idx on public.orders (location_id, customer_phone);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  name text not null,                 -- navn på kjøpstidspunktet
  quantity integer not null default 1 check (quantity > 0),
  unit_price_ore integer not null check (unit_price_ore >= 0),  -- inkl. tilvalg
  options jsonb not null default '[]'::jsonb,                   -- [{ "group": "Protein", "name": "Laks", "price_delta_ore": 3000 }]
  vat_rate_bp integer not null default 1500,
  total_ore integer not null check (total_ore >= 0),
  created_at timestamptz not null default now()
);
create index order_items_order_id_idx on public.order_items (order_id);
create index order_items_location_product_idx on public.order_items (location_id, product_id);

create table public.order_events (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  order_id uuid not null references public.orders (id) on delete cascade,
  type text not null,                 -- created, status_changed, note, refund …
  from_status public.order_status,
  to_status public.order_status,
  created_by uuid references public.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index order_events_order_id_idx on public.order_events (order_id, created_at);
create index order_events_location_id_idx on public.order_events (location_id);
create index order_events_created_by_idx on public.order_events (created_by);

-- Statusendring setter tidsstempler og logger en hendelse
create or replace function private.order_status_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_events (location_id, order_id, type, to_status, created_by)
    values (new.location_id, new.id, 'created', new.status, auth.uid());
    return null;
  end if;

  if new.status is distinct from old.status then
    insert into public.order_events (location_id, order_id, type, from_status, to_status, created_by)
    values (new.location_id, new.id, 'status_changed', old.status, new.status, auth.uid());
  end if;
  return null;
end;
$$;
revoke execute on function private.order_status_changed() from public, anon, authenticated;

create or replace function private.order_status_timestamps()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    case new.status
      when 'in_progress' then new.accepted_at := coalesce(new.accepted_at, now());
      when 'ready' then new.ready_at := coalesce(new.ready_at, now());
      when 'completed' then new.completed_at := coalesce(new.completed_at, now());
      when 'cancelled' then new.cancelled_at := coalesce(new.cancelled_at, now());
      else null;
    end case;
  end if;
  return new;
end;
$$;

create trigger order_status_timestamps before update of status on public.orders
  for each row execute function private.order_status_timestamps();
create trigger order_events_log after insert or update of status on public.orders
  for each row execute function private.order_status_changed();

-- Bonus (cashback) ---------------------------------------------------------
create table public.rewards_programs (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null unique references public.locations (id) on delete cascade,
  is_active boolean not null default false,
  earn_rate_bp integer not null default 500 check (earn_rate_bp between 0 and 10000),   -- 5 % tilbake
  min_redeem_ore integer not null default 5000 check (min_redeem_ore >= 0),
  max_redeem_pct_bp integer not null default 5000 check (max_redeem_pct_bp between 0 and 10000),
  expires_after_days integer check (expires_after_days > 0),
  applies_to_channels public.sales_channel[] not null default '{web,pos}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Rabatter -----------------------------------------------------------------
create type public.discount_kind as enum ('amount', 'percent');

create table public.discounts (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  name text not null,
  kind public.discount_kind not null,
  value integer not null check (value > 0),   -- øre for 'amount', basispunkter for 'percent'
  code text,                                  -- null = automatisk, uten kode
  valid_from timestamptz,
  valid_to timestamptz,
  is_active boolean not null default true,
  usage_count integer not null default 0,
  usage_limit integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (kind = 'amount' or value <= 10000),
  check (valid_to is null or valid_from is null or valid_to > valid_from)
);
create unique index discounts_location_code_idx on public.discounts (location_id, upper(code)) where code is not null;

-- Kanaler (nettbestilling, Wolt, Foodora) -----------------------------------
create type public.channel_kind as enum ('web', 'wolt', 'foodora');
create type public.channel_status as enum ('not_connected', 'connected', 'unpublished', 'published', 'paused');

create table public.channels (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  kind public.channel_kind not null,
  status public.channel_status not null default 'not_connected',
  guest_message text,                 -- statusmelding som vises for gjestene
  external_id text,                   -- id hos Wolt/Foodora når koblet til
  settings jsonb not null default '{}'::jsonb,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (location_id, kind)
);

-- Kasser og kassedager (grunnlag for SAF-T Kasse) ----------------------------
create table public.tills (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  name text not null,
  status text not null default 'not_connected', -- plassholder til kassesystem kobles på
  external_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index tills_location_id_idx on public.tills (location_id);

create table public.till_days (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  till_id uuid not null references public.tills (id) on delete cascade,
  business_date date not null,
  opened_at timestamptz,
  closed_at timestamptz,
  z_number integer,
  cash_ore bigint not null default 0,
  card_ore bigint not null default 0,
  vipps_ore bigint not null default 0,
  total_ore bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (till_id, business_date)
);
create index till_days_location_date_idx on public.till_days (location_id, business_date);

create trigger set_updated_at before update on public.customers for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.orders for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.rewards_programs for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.discounts for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.channels for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.tills for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.till_days for each row execute function private.set_updated_at();

-- Sanntid for kjøkkentavla (Pågående)
alter publication supabase_realtime add table public.orders;
