-- Statistikk og oppgjør: aggregater beregnes i databasen (raskt, og uten radgrensen på 1000 i API-et).
-- security invoker: RLS gjelder, så brukeren ser bare egne steder. Alle tidsbøtter i Europe/Oslo.

create or replace function public.sales_stats(
  loc uuid,
  p_from timestamptz,
  p_to timestamptz,
  p_channels public.sales_channel[] default null
)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with o as (
    select *
      from public.orders
     where location_id = loc
       and created_at >= p_from and created_at < p_to
       and (p_channels is null or channel = any (p_channels))
  ),
  ok as (select * from o where status <> 'cancelled'),
  days as (
    select d::date as day
      from generate_series((p_from at time zone 'Europe/Oslo')::date, ((p_to - interval '1 second') at time zone 'Europe/Oslo')::date, interval '1 day') d
  )
  select jsonb_build_object(
    'totals', (
      select jsonb_build_object(
        'sales', coalesce(sum(total_ore), 0),
        'orders', count(*),
        'tips', coalesce(sum(tip_ore), 0),
        'vat', coalesce(sum(vat_ore), 0)
      ) from ok
    ),
    'cancelled', (select jsonb_build_object('orders', count(*), 'amount', coalesce(sum(total_ore), 0)) from o where status = 'cancelled'),
    'by_channel', coalesce((
      select jsonb_agg(jsonb_build_object('channel', channel, 'sales', sales, 'orders', n) order by sales desc)
        from (select channel, sum(total_ore) sales, count(*) n from ok group by channel) x
    ), '[]'::jsonb),
    'by_delivery', coalesce((
      select jsonb_agg(jsonb_build_object('delivery_type', delivery_type, 'sales', sales, 'orders', n) order by sales desc)
        from (select delivery_type, sum(total_ore) sales, count(*) n from ok group by delivery_type) x
    ), '[]'::jsonb),
    'by_day', coalesce((
      select jsonb_agg(jsonb_build_object('day', days.day, 'sales', coalesce(x.sales, 0), 'orders', coalesce(x.n, 0), 'tips', coalesce(x.tips, 0)) order by days.day)
        from days
        left join (
          select (created_at at time zone 'Europe/Oslo')::date d, sum(total_ore) sales, count(*) n, sum(tip_ore) tips
            from ok group by 1
        ) x on x.d = days.day
    ), '[]'::jsonb),
    'by_hour', (
      select jsonb_agg(jsonb_build_object('hour', h, 'ordered', coalesce(a.n, 0), 'requested', coalesce(b.n, 0), 'sales', coalesce(a.sales, 0)) order by h)
        from generate_series(0, 23) h
        left join (select extract(hour from created_at at time zone 'Europe/Oslo')::int hr, count(*) n, sum(total_ore) sales from ok group by 1) a on a.hr = h
        left join (select extract(hour from coalesce(requested_at, created_at) at time zone 'Europe/Oslo')::int hr, count(*) n from ok group by 1) b on b.hr = h
    ),
    'products', coalesce((
      select jsonb_agg(jsonb_build_object('name', name, 'quantity', qty, 'sales', sales) order by qty desc, sales desc)
        from (
          select i.name, sum(i.quantity) qty, sum(i.total_ore) sales
            from public.order_items i
            join ok on ok.id = i.order_id
           group by i.name
           order by qty desc, sales desc
           limit 20
        ) p
    ), '[]'::jsonb),
    'payments', coalesce((
      select jsonb_agg(jsonb_build_object('method', m, 'sales', sales, 'orders', n) order by sales desc)
        from (select coalesce(payment_method, 'ukjent') m, sum(total_ore) sales, count(*) n from ok group by 1) x
    ), '[]'::jsonb)
  );
$$;

revoke execute on function public.sales_stats(uuid, timestamptz, timestamptz, public.sales_channel[]) from public, anon;
grant execute on function public.sales_stats(uuid, timestamptz, timestamptz, public.sales_channel[]) to authenticated;
