-- Lager: varer, leverandører, lagerbevegelser, varetelling, bestillinger (innkjøpsordre).
-- Vare- og leverandørregisteret er felles for organisasjonen (Palett); beholdning, telling og bestillinger er per sted.
-- Beholdning = summen av lagerbevegelser. Bevegelser kan ikke endres eller slettes, bare korrigeres med nye.
-- Forberedt for fase 2: salg/ordre-bevegelser (order_item_id), oppskrifter (stock_recipe_lines), GTIN for skanning,
-- innpris per bevegelse (lagerverdi og varekost per periode).

-- Typer -------------------------------------------------------------------------------------
create type public.stock_unit as enum ('stk', 'kg', 'liter', 'g', 'pakke');
create type public.supplier_order_method as enum ('epost', 'portal', 'telefon', 'edi');
create type public.stock_movement_type as enum ('mottak', 'telling', 'svinn', 'intern', 'salg');
create type public.purchase_order_status as enum ('utkast', 'sendt', 'delvis_mottatt', 'mottatt', 'kansellert');
create type public.stock_count_status as enum ('pagar', 'fullfort', 'forkastet');

-- Tilgangshjelpere (organisasjon) -------------------------------------------------------------
create or replace function private.has_org_access(org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_access ua
      join public.locations l on l.id = ua.location_id
     where l.organization_id = org and ua.user_id = (select auth.uid())
  );
$$;

create or replace function private.is_org_admin(org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_access ua
      join public.locations l on l.id = ua.location_id
     where l.organization_id = org and ua.user_id = (select auth.uid()) and ua.role = 'full'
  );
$$;
revoke execute on function private.has_org_access(uuid) from public, anon;
revoke execute on function private.is_org_admin(uuid) from public, anon;
grant execute on function private.has_org_access(uuid) to authenticated;
grant execute on function private.is_org_admin(uuid) to authenticated;

-- Leverandører og produsenter -------------------------------------------------------------------
create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  is_supplier boolean not null default true,     -- vi bestiller fra dem
  is_producer boolean not null default false,    -- produserer varer
  contact_name text check (char_length(contact_name) <= 200),
  phone text check (char_length(phone) <= 50),
  email text check (char_length(email) <= 200),
  order_email text check (char_length(order_email) <= 200),   -- hvis bestillinger skal til en annen adresse
  customer_number text check (char_length(customer_number) <= 100),
  order_method public.supplier_order_method not null default 'epost',
  portal_url text check (portal_url is null or portal_url ~ '^https?://'),
  min_order_ore integer check (min_order_ore is null or min_order_ore >= 0),
  note text check (char_length(note) <= 2000),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.users (id) on delete set null,
  check (is_supplier or is_producer)
);
create unique index suppliers_org_name_idx on public.suppliers (organization_id, lower(name));
create index suppliers_created_by_idx on public.suppliers (created_by);

-- «Bestill innen kl. 12 tirsdag, levering torsdag» (ukedag 1 = mandag … 7 = søndag)
create table public.supplier_delivery_slots (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  supplier_id uuid not null references public.suppliers (id) on delete cascade,
  order_weekday smallint not null check (order_weekday between 1 and 7),
  order_cutoff time not null default '12:00',
  delivery_weekday smallint not null check (delivery_weekday between 1 and 7),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (supplier_id, order_weekday, delivery_weekday)
);
create index supplier_delivery_slots_org_idx on public.supplier_delivery_slots (organization_id);

-- Varer (artikler) ---------------------------------------------------------------------------
create table public.stock_categories (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index stock_categories_org_name_idx on public.stock_categories (organization_id, lower(name));

create table public.stock_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  epd_nr text check (epd_nr ~ '^[0-9]{1,14}$'),
  article_no text check (char_length(article_no) between 1 and 50),
  gtin text check (gtin ~ '^[0-9]{8,14}$'),                      -- strekkode (fase 2: skanning)
  name text not null check (char_length(name) between 1 and 200),
  category_id uuid references public.stock_categories (id) on delete set null,
  producer_id uuid references public.suppliers (id) on delete set null,
  supplier_id uuid references public.suppliers (id) on delete set null,
  supplier_article_no text check (char_length(supplier_article_no) <= 100),
  base_unit public.stock_unit not null default 'stk',
  order_unit_name text not null default 'stk' check (char_length(order_unit_name) between 1 and 30),   -- «kartong», «kolli»
  order_unit_factor numeric(12, 3) not null default 1 check (order_unit_factor > 0),                 -- grunnenheter per bestillingsenhet
  price_ore integer check (price_ore is null or price_ore >= 0),                                      -- innpris per bestillingsenhet, eks. mva
  lead_time_days smallint not null default 2 check (lead_time_days between 0 and 90),
  default_min_qty numeric(12, 3) check (default_min_qty is null or default_min_qty >= 0),          -- grunnenhet; kan overstyres per sted
  default_max_qty numeric(12, 3) check (default_max_qty is null or default_max_qty >= 0),
  note text check (char_length(note) <= 2000),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.users (id) on delete set null,
  check (default_max_qty is null or default_min_qty is null or default_max_qty >= default_min_qty)
);
create unique index stock_items_org_epd_idx on public.stock_items (organization_id, epd_nr) where epd_nr is not null;
create unique index stock_items_org_article_idx on public.stock_items (organization_id, lower(article_no)) where article_no is not null;
create unique index stock_items_org_gtin_idx on public.stock_items (organization_id, gtin) where gtin is not null;
create index stock_items_org_name_idx on public.stock_items (organization_id, lower(name));
create index stock_items_category_idx on public.stock_items (category_id);
create index stock_items_producer_idx on public.stock_items (producer_id);
create index stock_items_supplier_idx on public.stock_items (supplier_id);
create index stock_items_created_by_idx on public.stock_items (created_by);

-- Min/maks og plassering per sted (overstyrer varens standard)
create table public.stock_item_settings (
  location_id uuid not null references public.locations (id) on delete cascade,
  item_id uuid not null references public.stock_items (id) on delete cascade,
  min_qty numeric(12, 3) check (min_qty is null or min_qty >= 0),
  max_qty numeric(12, 3) check (max_qty is null or max_qty >= 0),
  shelf text check (char_length(shelf) <= 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (location_id, item_id),
  check (max_qty is null or min_qty is null or max_qty >= min_qty)
);
create index stock_item_settings_item_idx on public.stock_item_settings (item_id);

-- Bestillinger (innkjøpsordre) ----------------------------------------------------------------
create table public.purchase_orders (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  number integer not null default 0,                -- settes av trigger, løpenummer per sted
  supplier_id uuid not null references public.suppliers (id) on delete restrict,
  status public.purchase_order_status not null default 'utkast',
  expected_date date,
  note text check (char_length(note) <= 2000),
  sent_at timestamptz,
  sent_by uuid references public.users (id) on delete set null,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.users (id) on delete set null,
  unique (location_id, number)
);
create index purchase_orders_location_status_idx on public.purchase_orders (location_id, status);
create index purchase_orders_supplier_idx on public.purchase_orders (supplier_id);
create index purchase_orders_created_by_idx on public.purchase_orders (created_by);
create index purchase_orders_sent_by_idx on public.purchase_orders (sent_by);

create table public.purchase_order_lines (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  purchase_order_id uuid not null references public.purchase_orders (id) on delete cascade,
  item_id uuid not null references public.stock_items (id) on delete restrict,
  qty numeric(12, 3) not null check (qty > 0),                 -- i bestillingsenhet
  unit_price_ore integer check (unit_price_ore is null or unit_price_ore >= 0),   -- per bestillingsenhet
  -- Øyeblikksbilde fra varen da linjen ble laget
  order_unit_name text not null,
  order_unit_factor numeric(12, 3) not null check (order_unit_factor > 0),
  supplier_article_no text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index purchase_order_lines_po_idx on public.purchase_order_lines (purchase_order_id, sort_order);
create index purchase_order_lines_item_idx on public.purchase_order_lines (item_id);
create index purchase_order_lines_location_idx on public.purchase_order_lines (location_id);

-- Varetelling ---------------------------------------------------------------------------------
create table public.stock_counts (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  status public.stock_count_status not null default 'pagar',
  title text check (char_length(title) <= 200),
  category_id uuid references public.stock_categories (id) on delete set null,   -- valgfritt: tell bare én kategori
  note text check (char_length(note) <= 2000),
  finished_at timestamptz,
  finished_by uuid references public.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.users (id) on delete set null
);
create index stock_counts_location_idx on public.stock_counts (location_id, created_at desc);
create index stock_counts_category_idx on public.stock_counts (category_id);
create index stock_counts_created_by_idx on public.stock_counts (created_by);
create index stock_counts_finished_by_idx on public.stock_counts (finished_by);

create table public.stock_count_lines (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  stock_count_id uuid not null references public.stock_counts (id) on delete cascade,
  item_id uuid not null references public.stock_items (id) on delete restrict,
  counted_qty numeric(12, 3) check (counted_qty is null or counted_qty >= 0),   -- grunnenhet; null = ikke talt
  expected_qty numeric(12, 3),                                                   -- beholdning da tellingen ble fullført
  counted_by uuid references public.users (id) on delete set null,
  counted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (stock_count_id, item_id)
);
create index stock_count_lines_item_idx on public.stock_count_lines (item_id);
create index stock_count_lines_location_idx on public.stock_count_lines (location_id);
create index stock_count_lines_counted_by_idx on public.stock_count_lines (counted_by);

-- Lagerbevegelser -----------------------------------------------------------------------------
create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  item_id uuid not null references public.stock_items (id) on delete restrict,
  type public.stock_movement_type not null,
  qty numeric(14, 3) not null check (qty <> 0),               -- grunnenhet; + inn, − ut
  unit_cost_ore numeric(14, 4) check (unit_cost_ore is null or unit_cost_ore >= 0),   -- innpris per grunnenhet (lagerverdi/varekost)
  occurred_at timestamptz not null default now(),
  comment text check (char_length(comment) <= 1000),
  -- Kilde
  purchase_order_line_id uuid references public.purchase_order_lines (id) on delete set null,
  stock_count_id uuid references public.stock_counts (id) on delete set null,
  order_item_id uuid references public.order_items (id) on delete set null,       -- fase 2: salg
  corrects_id uuid references public.stock_movements (id) on delete set null,      -- retting av en tidligere bevegelse
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.users (id) on delete set null,
  check (type not in ('svinn', 'intern', 'salg') or qty < 0 or corrects_id is not null)
);
create index stock_movements_location_item_idx on public.stock_movements (location_id, item_id, occurred_at desc);
create index stock_movements_location_occurred_idx on public.stock_movements (location_id, occurred_at desc);
create index stock_movements_item_idx on public.stock_movements (item_id);
create index stock_movements_po_line_idx on public.stock_movements (purchase_order_line_id);
create index stock_movements_count_idx on public.stock_movements (stock_count_id);
create index stock_movements_order_item_idx on public.stock_movements (order_item_id);
create index stock_movements_corrects_idx on public.stock_movements (corrects_id);
create index stock_movements_created_by_idx on public.stock_movements (created_by);

-- Beholdning per sted og vare (RLS gjelder via security_invoker)
create view public.stock_on_hand with (security_invoker = on) as
  select m.location_id, m.item_id, sum(m.qty) as qty, max(m.occurred_at) as last_movement_at
    from public.stock_movements m
   group by m.location_id, m.item_id;

-- Fase 2: oppskrifter (en rett trekker råvarer) --------------------------------------------------
create table public.stock_recipe_lines (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  item_id uuid not null references public.stock_items (id) on delete restrict,
  qty numeric(12, 4) not null check (qty > 0),     -- grunnenhet per solgt enhet, f.eks. 0,18 kg laks
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, item_id)
);
create index stock_recipe_lines_item_idx on public.stock_recipe_lines (item_id);
create index stock_recipe_lines_location_idx on public.stock_recipe_lines (location_id);

-- IK-Mat: varemottakskontroll kan høre til en bestilling
alter table public.ik_goods_receipts add column purchase_order_id uuid references public.purchase_orders (id) on delete set null;
create index ik_goods_receipts_po_idx on public.ik_goods_receipts (purchase_order_id);

-- Endringslogg ----------------------------------------------------------------------------------
create table public.stock_audit_log (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  location_id uuid references public.locations (id) on delete cascade,
  table_name text not null,
  row_id uuid,
  action text not null,
  old_data jsonb,
  new_data jsonb,
  changed_by uuid references public.users (id) on delete set null,
  changed_at timestamptz not null default now()
);
create index stock_audit_log_org_changed_idx on public.stock_audit_log (organization_id, changed_at desc);
create index stock_audit_log_row_idx on public.stock_audit_log (row_id);
create index stock_audit_log_changed_by_idx on public.stock_audit_log (changed_by);
create index stock_audit_log_location_idx on public.stock_audit_log (location_id);

create or replace function private.stock_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_new jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  v_row jsonb := coalesce(v_new, v_old);
  v_loc uuid := (v_row ->> 'location_id')::uuid;
  v_org uuid := (v_row ->> 'organization_id')::uuid;
begin
  if tg_op = 'UPDATE' and (v_old - 'updated_at') = (v_new - 'updated_at') then
    return new;
  end if;
  if v_org is null and v_loc is not null then
    select l.organization_id into v_org from public.locations l where l.id = v_loc;
  end if;
  insert into public.stock_audit_log (organization_id, location_id, table_name, row_id, action, old_data, new_data, changed_by)
  values (v_org, v_loc, tg_table_name, (v_row ->> 'id')::uuid, lower(tg_op), v_old, v_new, (select auth.uid()));
  return coalesce(new, old);
end;
$$;
revoke execute on function private.stock_audit() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['suppliers', 'supplier_delivery_slots', 'stock_categories', 'stock_items', 'stock_item_settings',
                           'purchase_orders', 'purchase_order_lines', 'stock_counts', 'stock_recipe_lines'] loop
    execute format('create trigger set_updated_at before update on public.%I for each row execute function private.set_updated_at()', t);
    execute format('create trigger stock_audit after insert or update or delete on public.%I for each row execute function private.stock_audit()', t);
  end loop;
  -- Bevegelser og tellelinjer logges ikke dobbelt: bevegelsene er selv en logg; tellelinjer har counted_by/counted_at
  execute 'create trigger set_updated_at before update on public.stock_count_lines for each row execute function private.set_updated_at()';
end $$;

-- Regler i databasen ------------------------------------------------------------------------------
-- Samme organisasjon/sted på koblede rader
create or replace function private.stock_check_refs()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid;
  v_po record;
begin
  if tg_table_name = 'stock_items' then
    if new.category_id is not null and not exists (select 1 from public.stock_categories c where c.id = new.category_id and c.organization_id = new.organization_id)
       or new.producer_id is not null and not exists (select 1 from public.suppliers s where s.id = new.producer_id and s.organization_id = new.organization_id)
       or new.supplier_id is not null and not exists (select 1 from public.suppliers s where s.id = new.supplier_id and s.organization_id = new.organization_id) then
      raise exception 'Kategori, produsent og leverandør må høre til samme firma' using errcode = '23514';
    end if;
  elsif tg_table_name = 'supplier_delivery_slots' then
    if not exists (select 1 from public.suppliers s where s.id = new.supplier_id and s.organization_id = new.organization_id) then
      raise exception 'Leverandøren hører til et annet firma' using errcode = '23514';
    end if;
  else
    -- Tabeller per sted: varen og leverandøren må høre til stedets firma
    select l.organization_id into v_org from public.locations l where l.id = new.location_id;
    if (to_jsonb(new) ? 'item_id') and not exists (select 1 from public.stock_items i where i.id = (to_jsonb(new) ->> 'item_id')::uuid and i.organization_id = v_org) then
      raise exception 'Varen hører til et annet firma' using errcode = '23514';
    end if;
    if tg_table_name = 'purchase_orders' and not exists (select 1 from public.suppliers s where s.id = new.supplier_id and s.organization_id = v_org) then
      raise exception 'Leverandøren hører til et annet firma' using errcode = '23514';
    end if;
    if tg_table_name = 'purchase_order_lines' then
      select po.location_id, po.status into v_po from public.purchase_orders po where po.id = new.purchase_order_id;
      if v_po.location_id is distinct from new.location_id then
        raise exception 'Linjen hører til et annet sted' using errcode = '23514';
      end if;
    end if;
    if tg_table_name = 'stock_count_lines' and not exists (select 1 from public.stock_counts c where c.id = new.stock_count_id and c.location_id = new.location_id) then
      raise exception 'Tellelinjen hører til et annet sted' using errcode = '23514';
    end if;
    if tg_table_name = 'stock_movements' then
      if new.purchase_order_line_id is not null and not exists (
           select 1 from public.purchase_order_lines pl where pl.id = new.purchase_order_line_id and pl.location_id = new.location_id and pl.item_id = new.item_id) then
        raise exception 'Bestillingslinjen passer ikke med varen eller stedet' using errcode = '23514';
      end if;
      if new.stock_count_id is not null and not exists (select 1 from public.stock_counts c where c.id = new.stock_count_id and c.location_id = new.location_id) then
        raise exception 'Tellingen hører til et annet sted' using errcode = '23514';
      end if;
    end if;
    if tg_table_name = 'stock_recipe_lines' and not exists (select 1 from public.products p where p.id = new.product_id and p.location_id = new.location_id) then
      raise exception 'Retten hører til et annet sted' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function private.stock_check_refs() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['stock_items', 'supplier_delivery_slots', 'stock_item_settings', 'purchase_orders', 'purchase_order_lines',
                           'stock_count_lines', 'stock_movements', 'stock_recipe_lines'] loop
    execute format('create trigger stock_check_refs before insert or update on public.%I for each row execute function private.stock_check_refs()', t);
  end loop;
end $$;

-- Bestillingsnummer per sted, og faste felt
create or replace function private.purchase_order_defaults()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform pg_advisory_xact_lock(hashtext('po:' || new.location_id::text));
    select coalesce(max(po.number), 0) + 1 into new.number from public.purchase_orders po where po.location_id = new.location_id;
  else
    new.number := old.number; new.location_id := old.location_id; new.created_by := old.created_by;
    if new.status = 'sendt' and old.status = 'utkast' and new.sent_at is null then
      new.sent_at := now(); new.sent_by := (select auth.uid());
    end if;
    if new.status in ('mottatt', 'kansellert') and old.status not in ('mottatt', 'kansellert') then
      new.closed_at := now();
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function private.purchase_order_defaults() from public, anon, authenticated;
create trigger purchase_order_defaults before insert or update on public.purchase_orders
  for each row execute function private.purchase_order_defaults();

-- Linjer kan bare endres mens bestillingen er utkast
create or replace function private.purchase_order_line_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status public.purchase_order_status;
begin
  select po.status into v_status from public.purchase_orders po
   where po.id = case when tg_op = 'DELETE' then old.purchase_order_id else new.purchase_order_id end;
  if v_status is distinct from 'utkast' then
    raise exception 'Bestillingen er sendt og kan ikke endres' using errcode = '23514';
  end if;
  return coalesce(new, old);
end;
$$;
revoke execute on function private.purchase_order_line_guard() from public, anon, authenticated;
create trigger purchase_order_line_guard before insert or update or delete on public.purchase_order_lines
  for each row execute function private.purchase_order_line_guard();

-- Varemottak oppdaterer status på bestillingen
create or replace function private.purchase_order_receipt_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_po uuid;
  v_status public.purchase_order_status;
  v_any boolean;
  v_all boolean;
begin
  for v_po in
    select distinct pl.purchase_order_id from inserted m join public.purchase_order_lines pl on pl.id = m.purchase_order_line_id
  loop
    select po.status into v_status from public.purchase_orders po where po.id = v_po;
    continue when v_status not in ('utkast', 'sendt', 'delvis_mottatt');
    select bool_or(coalesce(r.received, 0) > 0), bool_and(coalesce(r.received, 0) >= pl.qty * pl.order_unit_factor)
      into v_any, v_all
      from public.purchase_order_lines pl
      left join lateral (
        select sum(m.qty) as received from public.stock_movements m
         where m.purchase_order_line_id = pl.id and m.type = 'mottak'
      ) r on true
     where pl.purchase_order_id = v_po;
    update public.purchase_orders
       set status = case when v_all then 'mottatt'::public.purchase_order_status
                         when v_any then 'delvis_mottatt'::public.purchase_order_status
                         else status end
     where id = v_po;
  end loop;
  return null;
end;
$$;
revoke execute on function private.purchase_order_receipt_status() from public, anon, authenticated;
create trigger purchase_order_receipt_status after insert on public.stock_movements
  referencing new table as inserted for each statement execute function private.purchase_order_receipt_status();

-- Bevegelser er bare til innsetting; innpris fylles fra varen hvis den mangler
create or replace function private.stock_movement_defaults()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.unit_cost_ore is null then
    select case when i.price_ore is not null then i.price_ore / i.order_unit_factor end into new.unit_cost_ore
      from public.stock_items i where i.id = new.item_id;
  end if;
  new.created_by := coalesce((select auth.uid()), new.created_by);
  return new;
end;
$$;
revoke execute on function private.stock_movement_defaults() from public, anon, authenticated;
create trigger stock_movement_defaults before insert on public.stock_movements
  for each row execute function private.stock_movement_defaults();

-- Fullfør varetelling: lag justeringer for avvikene (kjører som innlogget bruker, RLS gjelder)
create or replace function public.finish_stock_count(p_count uuid)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_count public.stock_counts;
  v_n integer := 0;
begin
  select * into v_count from public.stock_counts where id = p_count for update;
  if v_count.id is null then
    raise exception 'Fant ikke tellingen' using errcode = 'P0002';
  end if;
  if v_count.status <> 'pagar' then
    raise exception 'Tellingen er allerede avsluttet' using errcode = '23514';
  end if;

  -- Beholdning nå (inkludert bevegelser som skjedde mens man talte)
  update public.stock_count_lines cl
     set expected_qty = coalesce((select sum(m.qty) from public.stock_movements m
                                   where m.location_id = cl.location_id and m.item_id = cl.item_id), 0)
   where cl.stock_count_id = p_count;

  insert into public.stock_movements (location_id, item_id, type, qty, stock_count_id, comment)
  select cl.location_id, cl.item_id, 'telling', cl.counted_qty - cl.expected_qty, p_count, 'Varetelling'
    from public.stock_count_lines cl
   where cl.stock_count_id = p_count and cl.counted_qty is not null and cl.counted_qty <> cl.expected_qty;
  get diagnostics v_n = row_count;

  update public.stock_counts set status = 'fullfort', finished_at = now(), finished_by = (select auth.uid()) where id = p_count;
  return v_n;
end;
$$;
revoke execute on function public.finish_stock_count(uuid) from public, anon;
grant execute on function public.finish_stock_count(uuid) to authenticated;

-- RLS ------------------------------------------------------------------------------------------------
alter table public.suppliers enable row level security;
alter table public.supplier_delivery_slots enable row level security;
alter table public.stock_categories enable row level security;
alter table public.stock_items enable row level security;
alter table public.stock_item_settings enable row level security;
alter table public.purchase_orders enable row level security;
alter table public.purchase_order_lines enable row level security;
alter table public.stock_counts enable row level security;
alter table public.stock_count_lines enable row level security;
alter table public.stock_movements enable row level security;
alter table public.stock_recipe_lines enable row level security;
alter table public.stock_audit_log enable row level security;

-- Register (firma): alle med tilgang leser, bare Full tilgang endrer. Ingen sletting (bruk «inaktiv»).
create policy "Lese leverandører" on public.suppliers for select to authenticated using (private.has_org_access(organization_id));
create policy "Admin legger til leverandører" on public.suppliers for insert to authenticated with check (private.is_org_admin(organization_id));
create policy "Admin endrer leverandører" on public.suppliers for update to authenticated
  using (private.is_org_admin(organization_id)) with check (private.is_org_admin(organization_id));

create policy "Lese leveringsdager" on public.supplier_delivery_slots for select to authenticated using (private.has_org_access(organization_id));
create policy "Admin legger til leveringsdager" on public.supplier_delivery_slots for insert to authenticated with check (private.is_org_admin(organization_id));
create policy "Admin endrer leveringsdager" on public.supplier_delivery_slots for update to authenticated
  using (private.is_org_admin(organization_id)) with check (private.is_org_admin(organization_id));
create policy "Admin fjerner leveringsdager" on public.supplier_delivery_slots for delete to authenticated using (private.is_org_admin(organization_id));

create policy "Lese kategorier" on public.stock_categories for select to authenticated using (private.has_org_access(organization_id));
create policy "Admin legger til kategorier" on public.stock_categories for insert to authenticated with check (private.is_org_admin(organization_id));
create policy "Admin endrer kategorier" on public.stock_categories for update to authenticated
  using (private.is_org_admin(organization_id)) with check (private.is_org_admin(organization_id));

create policy "Lese varer" on public.stock_items for select to authenticated using (private.has_org_access(organization_id));
create policy "Admin legger til varer" on public.stock_items for insert to authenticated with check (private.is_org_admin(organization_id));
create policy "Admin endrer varer" on public.stock_items for update to authenticated
  using (private.is_org_admin(organization_id)) with check (private.is_org_admin(organization_id));

-- Min/maks per sted: ledere
create policy "Lese min/maks" on public.stock_item_settings for select to authenticated using (private.has_location_access(location_id));
create policy "Ledere setter min/maks" on public.stock_item_settings for insert to authenticated
  with check (private.has_location_role(location_id, array['full', 'leader']::public.access_role[]));
create policy "Ledere endrer min/maks" on public.stock_item_settings for update to authenticated
  using (private.has_location_role(location_id, array['full', 'leader']::public.access_role[]))
  with check (private.has_location_role(location_id, array['full', 'leader']::public.access_role[]));

-- Bestillinger: alle på stedet leser (for varemottak), ledere lager og endrer
create policy "Lese bestillinger" on public.purchase_orders for select to authenticated using (private.has_location_access(location_id));
create policy "Ledere lager bestillinger" on public.purchase_orders for insert to authenticated
  with check (private.has_location_role(location_id, array['full', 'leader']::public.access_role[]));
create policy "Ledere endrer bestillinger" on public.purchase_orders for update to authenticated
  using (private.has_location_role(location_id, array['full', 'leader']::public.access_role[]))
  with check (private.has_location_role(location_id, array['full', 'leader']::public.access_role[]));

create policy "Lese bestillingslinjer" on public.purchase_order_lines for select to authenticated using (private.has_location_access(location_id));
create policy "Ledere legger til linjer" on public.purchase_order_lines for insert to authenticated
  with check (private.has_location_role(location_id, array['full', 'leader']::public.access_role[]));
create policy "Ledere endrer linjer" on public.purchase_order_lines for update to authenticated
  using (private.has_location_role(location_id, array['full', 'leader']::public.access_role[]))
  with check (private.has_location_role(location_id, array['full', 'leader']::public.access_role[]));
create policy "Ledere fjerner linjer i utkast" on public.purchase_order_lines for delete to authenticated
  using (private.has_location_role(location_id, array['full', 'leader']::public.access_role[]));

-- Telling: alle på stedet kan telle
create policy "Lese tellinger" on public.stock_counts for select to authenticated using (private.has_location_access(location_id));
create policy "Starte telling" on public.stock_counts for insert to authenticated with check (private.has_location_access(location_id));
create policy "Endre telling" on public.stock_counts for update to authenticated
  using (private.has_location_access(location_id)) with check (private.has_location_access(location_id));

create policy "Lese tellelinjer" on public.stock_count_lines for select to authenticated using (private.has_location_access(location_id));
create policy "Legge til tellelinjer" on public.stock_count_lines for insert to authenticated with check (private.has_location_access(location_id));
create policy "Føre opp antall" on public.stock_count_lines for update to authenticated
  using (private.has_location_access(location_id)) with check (private.has_location_access(location_id));

-- Bevegelser: alle på stedet fører mottak, telling, svinn og intern bruk. Salg føres bare av systemet (fase 2).
create policy "Lese bevegelser" on public.stock_movements for select to authenticated using (private.has_location_access(location_id));
create policy "Føre bevegelser" on public.stock_movements for insert to authenticated
  with check (private.has_location_access(location_id) and type <> 'salg');

create policy "Lese oppskrifter" on public.stock_recipe_lines for select to authenticated using (private.has_location_access(location_id));
create policy "Ledere legger til oppskrifter" on public.stock_recipe_lines for insert to authenticated
  with check (private.has_location_role(location_id, array['full', 'leader']::public.access_role[]));
create policy "Ledere endrer oppskrifter" on public.stock_recipe_lines for update to authenticated
  using (private.has_location_role(location_id, array['full', 'leader']::public.access_role[]))
  with check (private.has_location_role(location_id, array['full', 'leader']::public.access_role[]));
create policy "Ledere fjerner oppskriftslinjer" on public.stock_recipe_lines for delete to authenticated
  using (private.has_location_role(location_id, array['full', 'leader']::public.access_role[]));

create policy "Admin leser endringslogg" on public.stock_audit_log for select to authenticated using (private.is_org_admin(organization_id));

-- Bevegelser og logg skal aldri endres
revoke update, delete on public.stock_movements from anon, authenticated;
revoke insert, update, delete on public.stock_audit_log from anon, authenticated;

-- Sanntid for lageroversikten
alter publication supabase_realtime add table public.stock_movements;
