import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/locations";
import { isManagerRole } from "@/lib/roles";

/** Hvem er innlogget, hvilket sted og firma, og hva kan de gjøre i Lager. */
export const getStockContext = cache(async () => {
  const { current, userId } = await getAccess();
  if (!current || !userId) notFound();
  const supabase = await createClient();
  const { data: loc } = await supabase.from("locations").select("organization_id").eq("id", current.id).single();
  return {
    locationId: current.id,
    organizationId: loc!.organization_id,
    userId,
    role: current.role,
    /** Full tilgang: varer, priser og leverandører */
    isAdmin: current.role === "full",
    /** Leder eller full: bestillinger og min/maks */
    isManager: isManagerRole(current.role),
  };
});
export type StockContext = Awaited<ReturnType<typeof getStockContext>>;

export const ITEM_FIELDS =
  "id, epd_nr, article_no, gtin, name, category_id, producer_id, supplier_id, supplier_article_no, base_unit, order_unit_name, order_unit_factor, price_ore, lead_time_days, default_min_qty, default_max_qty, note, is_active" as const;
export const SUPPLIER_FIELDS =
  "id, name, is_supplier, is_producer, contact_name, phone, email, order_email, customer_number, order_method, portal_url, min_order_ore, note, is_active" as const;

/** Vare- og leverandørregisteret for firmaet, med min/maks for valgt sted. */
export async function getCatalog(ctx: StockContext) {
  const supabase = await createClient();
  const [cats, sups, slots, items, settings] = await Promise.all([
    supabase.from("stock_categories").select("id, name, sort_order").eq("organization_id", ctx.organizationId).order("sort_order").order("name"),
    supabase.from("suppliers").select(SUPPLIER_FIELDS).eq("organization_id", ctx.organizationId).order("name"),
    supabase.from("supplier_delivery_slots").select("id, supplier_id, order_weekday, order_cutoff, delivery_weekday").eq("organization_id", ctx.organizationId).order("order_weekday"),
    supabase.from("stock_items").select(ITEM_FIELDS).eq("organization_id", ctx.organizationId).order("name"),
    supabase.from("stock_item_settings").select("item_id, min_qty, max_qty, shelf").eq("location_id", ctx.locationId),
  ]);
  for (const r of [cats, sups, slots, items, settings]) if (r.error) throw new Error(`Kunne ikke hente lagerregisteret: ${r.error.message}`);
  const levels = new Map(settings.data!.map((s) => [s.item_id, s]));
  return {
    categories: cats.data!,
    suppliers: sups.data!.map((s) => ({ ...s, slots: slots.data!.filter((x) => x.supplier_id === s.id) })),
    items: items.data!.map((i) => {
      const l = levels.get(i.id);
      return {
        ...i,
        order_unit_factor: Number(i.order_unit_factor),
        min_qty: l?.min_qty ?? i.default_min_qty,
        max_qty: l?.max_qty ?? i.default_max_qty,
        shelf: l?.shelf ?? null,
      };
    }),
  };
}
export type Catalog = Awaited<ReturnType<typeof getCatalog>>;
export type CatalogItem = Catalog["items"][number];
export type CatalogSupplier = Catalog["suppliers"][number];

/** Beholdning per vare på valgt sted (fra lagerbevegelser). */
export async function getOnHand(ctx: StockContext) {
  const supabase = await createClient();
  const { data, error } = await supabase.from("stock_on_hand").select("item_id, qty, last_movement_at").eq("location_id", ctx.locationId);
  if (error) throw new Error(`Kunne ikke hente beholdning: ${error.message}`);
  return new Map((data ?? []).map((r) => [r.item_id!, { qty: Number(r.qty ?? 0), last: r.last_movement_at }]));
}

/** Bestilt, ikke mottatt (grunnenhet) per vare: sendte og delvis mottatte bestillinger. */
export async function getOnOrder(ctx: StockContext) {
  const supabase = await createClient();
  const { data: lines, error } = await supabase
    .from("purchase_order_lines")
    .select("id, item_id, qty, order_unit_factor, purchase_orders!inner (status)")
    .eq("location_id", ctx.locationId)
    .in("purchase_orders.status", ["sendt", "delvis_mottatt"]);
  if (error) throw new Error(`Kunne ikke hente bestillinger: ${error.message}`);
  const ids = (lines ?? []).map((l) => l.id);
  const received = new Map<string, number>();
  if (ids.length) {
    const { data: mv } = await supabase.from("stock_movements").select("purchase_order_line_id, qty").in("purchase_order_line_id", ids).eq("type", "mottak");
    for (const m of mv ?? []) received.set(m.purchase_order_line_id!, (received.get(m.purchase_order_line_id!) ?? 0) + Number(m.qty));
  }
  const out = new Map<string, number>();
  for (const l of lines ?? []) {
    const left = Math.max(0, Number(l.qty) * Number(l.order_unit_factor) - (received.get(l.id) ?? 0));
    if (left > 0) out.set(l.item_id, (out.get(l.item_id) ?? 0) + left);
  }
  return out;
}

export type StockRow = CatalogItem & { on_hand: number; on_order: number; last_movement_at: string | null; status: "tom" | "under" | "ok" | "uten_min" };

/** Lageroversikt: aktive varer med beholdning, bestilt og status mot minimum. */
export async function getStockOverview(ctx: StockContext) {
  const [catalog, onHand, onOrder] = await Promise.all([getCatalog(ctx), getOnHand(ctx), getOnOrder(ctx)]);
  const rows: StockRow[] = catalog.items
    .filter((i) => i.is_active || (onHand.get(i.id)?.qty ?? 0) !== 0)
    .map((i) => {
      const q = onHand.get(i.id)?.qty ?? 0;
      const min = i.min_qty === null ? null : Number(i.min_qty);
      const status: StockRow["status"] = min === null ? "uten_min" : q <= 0 && min > 0 ? "tom" : q < min ? "under" : "ok";
      return { ...i, min_qty: min, max_qty: i.max_qty === null ? null : Number(i.max_qty), on_hand: q, on_order: onOrder.get(i.id) ?? 0, last_movement_at: onHand.get(i.id)?.last ?? null, status };
    });
  return { ...catalog, rows };
}
export type StockOverview = Awaited<ReturnType<typeof getStockOverview>>;

// Bestillinger --------------------------------------------------------------------------------------

export async function getPurchaseOrders(ctx: StockContext) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("purchase_orders")
    .select("id, number, status, supplier_id, expected_date, sent_at, created_at, closed_at, suppliers (name, order_method), purchase_order_lines (qty, unit_price_ore)")
    .eq("location_id", ctx.locationId)
    .order("created_at", { ascending: false })
    .limit(300);
  if (error) throw new Error(`Kunne ikke hente bestillinger: ${error.message}`);
  return (data ?? []).map((po) => {
    const s = po.suppliers as unknown as { name: string; order_method: string } | null;
    const lines = po.purchase_order_lines ?? [];
    return {
      id: po.id,
      number: po.number,
      status: po.status,
      supplier_id: po.supplier_id,
      supplier: s?.name ?? "Ukjent",
      order_method: s?.order_method ?? "epost",
      expected_date: po.expected_date,
      sent_at: po.sent_at,
      created_at: po.created_at,
      closed_at: po.closed_at,
      line_count: lines.length,
      total_ore: lines.reduce((sum, l) => sum + Math.round(Number(l.qty) * (l.unit_price_ore ?? 0)), 0),
    };
  });
}
export type PurchaseOrderListRow = Awaited<ReturnType<typeof getPurchaseOrders>>[number];

/** Én bestilling med linjer, mottatt så langt, leverandør og sted (til e-post/PDF). */
export async function getPurchaseOrder(ctx: StockContext, id: string) {
  const supabase = await createClient();
  const { data: po } = await supabase
    .from("purchase_orders")
    .select("id, number, status, supplier_id, expected_date, note, sent_at, sent_by, created_at, created_by, closed_at")
    .eq("id", id)
    .eq("location_id", ctx.locationId)
    .maybeSingle();
  if (!po) return null;
  const [lines, supplier, slots, location, receipts] = await Promise.all([
    supabase
      .from("purchase_order_lines")
      .select("id, item_id, qty, unit_price_ore, order_unit_name, order_unit_factor, supplier_article_no, sort_order, stock_items (name, article_no, epd_nr, base_unit)")
      .eq("purchase_order_id", id)
      .order("sort_order")
      .order("created_at"),
    supabase.from("suppliers").select(SUPPLIER_FIELDS).eq("id", po.supplier_id).single(),
    supabase.from("supplier_delivery_slots").select("order_weekday, order_cutoff, delivery_weekday").eq("supplier_id", po.supplier_id),
    supabase.from("locations").select("name, street, postal_code, city, phone, email").eq("id", ctx.locationId).single(),
    supabase.from("ik_goods_receipts").select("id, received_at, temperature_c, accepted, packaging_ok, dates_ok, labelling_ok, comment, deviation_id").eq("purchase_order_id", id).is("deleted_at", null).order("received_at"),
  ]);
  const ids = (lines.data ?? []).map((l) => l.id);
  const received = new Map<string, number>();
  const receiptLog: { occurred_at: string; qty: number; line_id: string; created_by: string | null; comment: string | null }[] = [];
  if (ids.length) {
    const { data: mv } = await supabase
      .from("stock_movements")
      .select("purchase_order_line_id, qty, occurred_at, created_by, comment")
      .in("purchase_order_line_id", ids)
      .eq("type", "mottak")
      .order("occurred_at");
    for (const m of mv ?? []) {
      received.set(m.purchase_order_line_id!, (received.get(m.purchase_order_line_id!) ?? 0) + Number(m.qty));
      receiptLog.push({ occurred_at: m.occurred_at, qty: Number(m.qty), line_id: m.purchase_order_line_id!, created_by: m.created_by, comment: m.comment });
    }
  }
  return {
    ...po,
    supplier: { ...supplier.data!, slots: slots.data ?? [] },
    location: location.data!,
    receipts: receipts.data ?? [],
    receiptLog,
    lines: (lines.data ?? []).map((l) => {
      const item = l.stock_items as unknown as { name: string; article_no: string | null; epd_nr: string | null; base_unit: string };
      const factor = Number(l.order_unit_factor);
      const rec = received.get(l.id) ?? 0;
      return {
        id: l.id,
        item_id: l.item_id,
        name: item.name,
        article_no: item.article_no,
        epd_nr: item.epd_nr,
        base_unit: item.base_unit,
        qty: Number(l.qty),
        unit_price_ore: l.unit_price_ore,
        order_unit_name: l.order_unit_name,
        order_unit_factor: factor,
        supplier_article_no: l.supplier_article_no,
        /** mottatt i grunnenhet */
        received_base: rec,
        /** mottatt omregnet til bestillingsenhet */
        received: rec / factor,
      };
    }),
  };
}
export type PurchaseOrderDetail = NonNullable<Awaited<ReturnType<typeof getPurchaseOrder>>>;

// Bestillingsforslag ---------------------------------------------------------------------------------

export type SuggestionMethod = "minmax" | "forbruk";

/** Forslag per vare fra databasefunksjonen stock_suggestions, med vare- og leverandørinfo. */
export async function getSuggestions(ctx: StockContext, method: SuggestionMethod = "minmax") {
  const supabase = await createClient();
  const [catalog, sugg, drafts] = await Promise.all([
    getCatalog(ctx),
    supabase.rpc("stock_suggestions", { p_location: ctx.locationId, p_method: method }),
    supabase.from("purchase_orders").select("id, number, supplier_id").eq("location_id", ctx.locationId).eq("status", "utkast"),
  ]);
  if (sugg.error) throw new Error(`Kunne ikke lage forslag: ${sugg.error.message}`);
  const items = new Map(catalog.items.map((i) => [i.id, i]));
  const rows = (sugg.data ?? []).map((s) => {
    const it = items.get(s.item_id)!;
    return {
      item_id: s.item_id,
      supplier_id: s.supplier_id,
      name: it.name,
      article_no: it.article_no,
      supplier_article_no: it.supplier_article_no,
      base_unit: it.base_unit,
      order_unit_name: it.order_unit_name,
      order_unit_factor: Number(s.order_unit_factor),
      price_ore: it.price_ore,
      on_hand: Number(s.on_hand),
      on_order: Number(s.on_order),
      min_qty: s.min_qty === null ? null : Number(s.min_qty),
      max_qty: s.max_qty === null ? null : Number(s.max_qty),
      avg_daily_use: Number(s.avg_daily_use),
      target_qty: Number(s.target_qty),
      need_qty: Number(s.need_qty),
      suggested_units: Number(s.suggested_units),
    };
  });
  return {
    rows,
    suppliers: catalog.suppliers,
    drafts: drafts.data ?? [],
    /** Varer med min/maks men uten leverandør kan ikke bestilles fra forslaget */
    itemsWithoutSupplier: rows.filter((r) => !r.supplier_id).length,
  };
}
export type Suggestions = Awaited<ReturnType<typeof getSuggestions>>;
export type SuggestionRow = Suggestions["rows"][number];
