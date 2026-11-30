-- Palett Backoffice · fase 8: gjester, rabatter, kanaler

-- Kunder: notat og samtykke til markedsføring
alter table public.customers
  add column note text check (char_length(note) <= 1000),
  add column marketing_consent boolean not null default false;

-- Rabatter: kanaler og minstebeløp
alter table public.discounts
  add column channels public.sales_channel[] not null default '{web,pos,kiosk}',
  add column min_order_ore integer not null default 0 check (min_order_ore >= 0);

-- Kundeliste med ordretall og omsetning (unngår radgrensen ved å aggregere i databasen)
create or replace function public.customer_list(loc uuid)
returns table (
  id uuid,
  name text,
  phone text,
  email text,
  platform public.customer_platform,
  reward_balance_ore integer,
  marketing_consent boolean,
  note text,
  created_at timestamptz,
  orders_count integer,
  total_ore bigint,
  first_order_at timestamptz,
  last_order_at timestamptz,
  top_channel public.sales_channel
)
language sql
stable
security invoker
set search_path = ''
as $$
  select c.id, c.name, c.phone, c.email, c.platform, c.reward_balance_ore, c.marketing_consent, c.note, c.created_at,
         coalesce(s.n, 0)::integer, coalesce(s.total, 0)::bigint, s.first_at, s.last_at, s.top_channel
    from public.customers c
    left join lateral (
      select count(*) as n,
             sum(o.total_ore) as total,
             min(o.created_at) as first_at,
             max(o.created_at) as last_at,
             mode() within group (order by o.channel) as top_channel
        from public.orders o
       where o.customer_id = c.id and o.status <> 'cancelled'
    ) s on true
   where c.location_id = loc;
$$;

-- «Glem kunden» (GDPR): fjerner personopplysninger fra ordrene og sletter kunden.
-- Ordrene beholdes for regnskap. Bare leder og full tilgang.
create or replace function public.forget_customer(p_customer uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare v_loc uuid;
begin
  select location_id into v_loc from public.customers where id = p_customer;
  if v_loc is null then raise exception 'Fant ikke kunden'; end if;
  if not private.has_location_role(v_loc, '{full,leader}') then
    raise exception 'Mangler tilgang' using errcode = '42501';
  end if;
  update public.orders
     set customer_name = null, customer_phone = null, delivery_address = null, customer_id = null
   where customer_id = p_customer;
  delete from public.customers where id = p_customer;
end;
$$;

revoke execute on function public.customer_list(uuid) from public, anon;
revoke execute on function public.forget_customer(uuid) from public, anon;
grant execute on function public.customer_list(uuid) to authenticated;
grant execute on function public.forget_customer(uuid) to authenticated;
