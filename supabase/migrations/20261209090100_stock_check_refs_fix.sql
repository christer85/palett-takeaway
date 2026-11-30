-- Rettelse: PL/pgSQL kortslutter ikke «and», så felt som bare finnes på noen tabeller må sjekkes i egne if-blokker.
create or replace function private.stock_check_refs()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid;
  v_row jsonb := to_jsonb(new);
begin
  if tg_table_name = 'stock_items' then
    if new.category_id is not null and not exists (select 1 from public.stock_categories c where c.id = new.category_id and c.organization_id = new.organization_id) then
      raise exception 'Kategorien hører til et annet firma' using errcode = '23514';
    end if;
    if new.producer_id is not null and not exists (select 1 from public.suppliers s where s.id = new.producer_id and s.organization_id = new.organization_id) then
      raise exception 'Produsenten hører til et annet firma' using errcode = '23514';
    end if;
    if new.supplier_id is not null and not exists (select 1 from public.suppliers s where s.id = new.supplier_id and s.organization_id = new.organization_id) then
      raise exception 'Leverandøren hører til et annet firma' using errcode = '23514';
    end if;
    return new;
  end if;

  if tg_table_name = 'supplier_delivery_slots' then
    if not exists (select 1 from public.suppliers s where s.id = new.supplier_id and s.organization_id = new.organization_id) then
      raise exception 'Leverandøren hører til et annet firma' using errcode = '23514';
    end if;
    return new;
  end if;

  -- Tabeller per sted: varen og leverandøren må høre til stedets firma
  select l.organization_id into v_org from public.locations l where l.id = (v_row ->> 'location_id')::uuid;

  if v_row ? 'item_id' then
    if not exists (select 1 from public.stock_items i where i.id = (v_row ->> 'item_id')::uuid and i.organization_id = v_org) then
      raise exception 'Varen hører til et annet firma' using errcode = '23514';
    end if;
  end if;

  if tg_table_name = 'purchase_orders' then
    if not exists (select 1 from public.suppliers s where s.id = (v_row ->> 'supplier_id')::uuid and s.organization_id = v_org) then
      raise exception 'Leverandøren hører til et annet firma' using errcode = '23514';
    end if;
  elsif tg_table_name = 'purchase_order_lines' then
    if not exists (select 1 from public.purchase_orders po where po.id = (v_row ->> 'purchase_order_id')::uuid and po.location_id = (v_row ->> 'location_id')::uuid) then
      raise exception 'Linjen hører til et annet sted' using errcode = '23514';
    end if;
  elsif tg_table_name = 'stock_count_lines' then
    if not exists (select 1 from public.stock_counts c where c.id = (v_row ->> 'stock_count_id')::uuid and c.location_id = (v_row ->> 'location_id')::uuid) then
      raise exception 'Tellelinjen hører til et annet sted' using errcode = '23514';
    end if;
  elsif tg_table_name = 'stock_movements' then
    if v_row ->> 'purchase_order_line_id' is not null then
      if not exists (select 1 from public.purchase_order_lines pl
                      where pl.id = (v_row ->> 'purchase_order_line_id')::uuid
                        and pl.location_id = (v_row ->> 'location_id')::uuid
                        and pl.item_id = (v_row ->> 'item_id')::uuid) then
        raise exception 'Bestillingslinjen passer ikke med varen eller stedet' using errcode = '23514';
      end if;
    end if;
    if v_row ->> 'stock_count_id' is not null then
      if not exists (select 1 from public.stock_counts c where c.id = (v_row ->> 'stock_count_id')::uuid and c.location_id = (v_row ->> 'location_id')::uuid) then
        raise exception 'Tellingen hører til et annet sted' using errcode = '23514';
      end if;
    end if;
  elsif tg_table_name = 'stock_recipe_lines' then
    if not exists (select 1 from public.products p where p.id = (v_row ->> 'product_id')::uuid and p.location_id = (v_row ->> 'location_id')::uuid) then
      raise exception 'Retten hører til et annet sted' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;
