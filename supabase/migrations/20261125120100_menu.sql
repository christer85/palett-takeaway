-- Palett Backoffice · meny: varegrupper (mva), kategorier, produkter, tilvalg og varianter

-- Varegruppe knytter produkter til mva-sats per serveringsform (basispunkter: 1500 = 15 %)
create table public.goods_groups (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  name text not null,
  vat_takeaway_bp integer not null default 1500 check (vat_takeaway_bp between 0 and 10000),
  vat_eat_in_bp integer not null default 2500 check (vat_eat_in_bp between 0 and 10000),
  vat_delivery_bp integer not null default 1500 check (vat_delivery_bp between 0 and 10000),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (location_id, name)
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  name text not null,
  description text,
  sort_order integer not null default 0,
  is_visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index categories_location_sort_idx on public.categories (location_id, sort_order);

-- kind = 'heading' er en mellomoverskrift i en kategori (ingen pris)
create type public.product_kind as enum ('product', 'heading');

create table public.products (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  category_id uuid not null references public.categories (id) on delete cascade,
  goods_group_id uuid references public.goods_groups (id) on delete set null,
  kind public.product_kind not null default 'product',
  name text not null,
  description text,
  price_ore integer not null default 0 check (price_ore >= 0),
  image_url text,
  sell_pos boolean not null default true,       -- Kasse
  sell_online boolean not null default true,    -- Nett og app
  allow_pickup boolean not null default true,
  allow_delivery boolean not null default true,
  available_from time,                          -- null = alle tider
  available_to time,
  is_sold_out boolean not null default false,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (kind = 'product' or price_ore = 0)
);
create index products_location_category_sort_idx on public.products (location_id, category_id, sort_order);
create index products_category_id_idx on public.products (category_id);
create index products_goods_group_id_idx on public.products (goods_group_id);

-- Tilvalgsgrupper (f.eks. «Velg protein», «Størrelse», «Ekstra saus»), gjenbrukbare på tvers av produkter
create table public.option_groups (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  name text not null,
  min_select integer not null default 0 check (min_select >= 0),
  max_select integer not null default 1 check (max_select >= 1),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (max_select >= min_select)
);
create index option_groups_location_id_idx on public.option_groups (location_id);

create table public.product_options (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  option_group_id uuid not null references public.option_groups (id) on delete cascade,
  name text not null,
  price_delta_ore integer not null default 0,
  is_default boolean not null default false,
  is_sold_out boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index product_options_group_sort_idx on public.product_options (option_group_id, sort_order);
create index product_options_location_id_idx on public.product_options (location_id);

-- Hvilke tilvalgsgrupper hører til hvilke produkter
create table public.product_option_groups (
  product_id uuid not null references public.products (id) on delete cascade,
  option_group_id uuid not null references public.option_groups (id) on delete cascade,
  location_id uuid not null references public.locations (id) on delete cascade,
  sort_order integer not null default 0,
  primary key (product_id, option_group_id)
);
create index product_option_groups_group_idx on public.product_option_groups (option_group_id);
create index product_option_groups_location_idx on public.product_option_groups (location_id);

create trigger set_updated_at before update on public.goods_groups for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.categories for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.products for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.option_groups for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.product_options for each row execute function private.set_updated_at();
