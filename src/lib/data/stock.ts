import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/locations";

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
    isManager: current.role !== "employee",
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
