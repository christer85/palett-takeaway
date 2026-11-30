-- Bestillingsforslag. Kjører som innlogget bruker (RLS gjelder).
-- Metode 'minmax' (nå): bestill når beholdning + bestilt < minimum, fyll opp til ønsket beholdning.
-- Metode 'forbruk' (når salg trekker fra lageret): snittforbruk siste p_days dager × (leveringstid + p_cover_days).
-- Antall rundes alltid opp til hel bestillingsenhet.
create or replace function public.stock_suggestions(
  p_location uuid,
  p_method text default 'minmax',
  p_days integer default 28,
  p_cover_days integer default 7
)
returns table (
  item_id uuid,
  supplier_id uuid,
  on_hand numeric,
  on_order numeric,
  min_qty numeric,
  max_qty numeric,
  avg_daily_use numeric,
  reorder_point numeric,
  target_qty numeric,
  need_qty numeric,
  order_unit_factor numeric,
  suggested_units numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
  with items as (
    select i.id, i.supplier_id, i.order_unit_factor, i.lead_time_days,
           coalesce(s.min_qty, i.default_min_qty) as min_qty,
           coalesce(s.max_qty, i.default_max_qty) as max_qty
      from public.stock_items i
      join public.locations l on l.id = p_location and l.organization_id = i.organization_id
      left join public.stock_item_settings s on s.item_id = i.id and s.location_id = p_location
     where i.is_active
  ),
  hand as (
    select m.item_id, sum(m.qty) as qty
      from public.stock_movements m
     where m.location_id = p_location
     group by m.item_id
  ),
  use as (
    select m.item_id, -sum(m.qty) / greatest(p_days, 1) as per_day
      from public.stock_movements m
     where m.location_id = p_location
       and m.type in ('salg', 'intern', 'svinn')
       and m.occurred_at >= now() - make_interval(days => greatest(p_days, 1))
     group by m.item_id
  ),
  ordered as (
    select pl.item_id,
           sum(greatest(pl.qty * pl.order_unit_factor - coalesce(r.received, 0), 0)) as qty
      from public.purchase_order_lines pl
      join public.purchase_orders po on po.id = pl.purchase_order_id
      left join lateral (
        select sum(m.qty) as received from public.stock_movements m
         where m.purchase_order_line_id = pl.id and m.type = 'mottak'
      ) r on true
     where pl.location_id = p_location and po.status in ('sendt', 'delvis_mottatt')
     group by pl.item_id
  ),
  calc as (
    select it.id as item_id, it.supplier_id,
           coalesce(h.qty, 0) as on_hand,
           coalesce(o.qty, 0) as on_order,
           it.min_qty, it.max_qty,
           greatest(coalesce(u.per_day, 0), 0) as avg_daily_use,
           it.order_unit_factor,
           case when p_method = 'forbruk'
                then greatest(coalesce(u.per_day, 0), 0) * it.lead_time_days
                else it.min_qty end as reorder_point,
           case when p_method = 'forbruk'
                then greatest(coalesce(u.per_day, 0), 0) * (it.lead_time_days + greatest(p_cover_days, 0))
                else coalesce(it.max_qty, it.min_qty) end as target_qty
      from items it
      left join hand h on h.item_id = it.id
      left join ordered o on o.item_id = it.id
      left join use u on u.item_id = it.id
  )
  select c.item_id, c.supplier_id, c.on_hand, c.on_order, c.min_qty, c.max_qty, round(c.avg_daily_use, 3),
         round(c.reorder_point, 3), round(c.target_qty, 3),
         round(c.target_qty - (c.on_hand + c.on_order), 3) as need_qty,
         c.order_unit_factor,
         ceil(round((c.target_qty - (c.on_hand + c.on_order)) / c.order_unit_factor, 6)) as suggested_units
    from calc c
   where c.reorder_point is not null
     and c.target_qty > 0
     and c.on_hand + c.on_order < c.reorder_point
     and c.target_qty - (c.on_hand + c.on_order) > 0;
$$;
revoke execute on function public.stock_suggestions(uuid, text, integer, integer) from public, anon;
grant execute on function public.stock_suggestions(uuid, text, integer, integer) to authenticated;
