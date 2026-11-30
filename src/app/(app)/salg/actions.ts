"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/locations";
import type { DeliveryType, OrderStatus, SalesChannel } from "@/lib/orders";

type Result = { ok: boolean; message?: string };

async function member() {
  const { current } = await getAccess();
  if (!current) return null;
  return { locationId: current.id, role: current.role, supabase: await createClient() };
}

const refresh = () => {
  revalidatePath("/salg", "layout");
  revalidatePath("/");
};

/** Full ordre med linjer og hendelser, til sidepanelet. */
export async function getOrderDetail(id: string) {
  const ctx = await member();
  if (!ctx) return null;
  const { data } = await ctx.supabase
    .from("orders")
    .select(
      "*, order_items (id, name, quantity, unit_price_ore, total_ore, vat_rate_bp, options), order_events (id, type, from_status, to_status, created_at)",
    )
    .eq("id", id)
    .eq("location_id", ctx.locationId)
    .order("created_at", { referencedTable: "order_events" })
    .single();
  return data;
}

export type OrderDetail = NonNullable<Awaited<ReturnType<typeof getOrderDetail>>>;

/** Flytter ordren ett steg. «from» hindrer at to klikk samtidig hopper over et steg. */
export async function setOrderStatus(id: string, from: OrderStatus, to: OrderStatus): Promise<Result> {
  const ctx = await member();
  if (!ctx) return { ok: false, message: "Ingen tilgang." };
  const { data, error } = await ctx.supabase
    .from("orders")
    .update({ status: to })
    .eq("id", id)
    .eq("location_id", ctx.locationId)
    .eq("status", from)
    .select("id");
  if (error) return { ok: false, message: "Kunne ikke oppdatere ordren." };
  if (!data.length) return { ok: false, message: "Ordren er allerede endret av noen andre." };
  refresh();
  return { ok: true };
}

export async function setFollowUp(id: string, value: boolean): Promise<Result> {
  const ctx = await member();
  if (!ctx) return { ok: false, message: "Ingen tilgang." };
  const { error } = await ctx.supabase.from("orders").update({ needs_follow_up: value }).eq("id", id).eq("location_id", ctx.locationId);
  if (error) return { ok: false, message: "Kunne ikke lagre." };
  refresh();
  return { ok: true, message: value ? "Merket for oppfølging." : "Oppfølging er fullført." };
}

export async function cancelOrder(id: string): Promise<Result> {
  const ctx = await member();
  if (!ctx) return { ok: false, message: "Ingen tilgang." };
  const { data, error } = await ctx.supabase
    .from("orders")
    .update({ status: "cancelled", needs_follow_up: true })
    .eq("id", id)
    .eq("location_id", ctx.locationId)
    .in("status", ["new", "in_progress", "ready"])
    .select("id");
  if (error || !data.length) return { ok: false, message: "Ordren kan ikke kanselleres." };
  refresh();
  return { ok: true, message: "Ordren er kansellert og merket for oppfølging (refusjon)." };
}

// Ny bestilling ----------------------------------------------------------------

export type NewOrderInput = {
  channel: SalesChannel;
  delivery_type: DeliveryType;
  customer_name: string;
  customer_phone: string;
  delivery_address: string;
  note: string;
  requested_at: string | null; // ISO
  items: { product_id: string; quantity: number; option_ids: string[] }[];
};

/** Lager en ordre. Priser og mva hentes fra databasen, aldri fra nettleseren. */
export async function createOrder(input: NewOrderInput): Promise<Result & { orderNumber?: number }> {
  const ctx = await member();
  if (!ctx) return { ok: false, message: "Ingen tilgang." };
  const items = input.items.filter((i) => Number.isInteger(i.quantity) && i.quantity > 0 && i.quantity <= 99);
  if (!items.length) return { ok: false, message: "Legg til minst én vare." };
  if (input.delivery_type === "delivery" && !input.delivery_address.trim()) return { ok: false, message: "Skriv inn leveringsadresse." };
  const phone = input.customer_phone.replace(/\D/g, "");
  if (phone && !/^(47)?\d{8}$/.test(phone)) return { ok: false, message: "Ugyldig telefonnummer." };

  const productIds = [...new Set(items.map((i) => i.product_id))];
  const [prods, links, opts] = await Promise.all([
    ctx.supabase
      .from("products")
      .select("id, name, price_ore, is_sold_out, is_active, kind, goods_groups (vat_takeaway_bp, vat_eat_in_bp, vat_delivery_bp)")
      .in("id", productIds)
      .eq("location_id", ctx.locationId),
    ctx.supabase.from("product_option_groups").select("product_id, option_group_id").in("product_id", productIds),
    ctx.supabase.from("product_options").select("id, option_group_id, name, price_delta_ore, is_sold_out, option_groups (name)").eq("location_id", ctx.locationId),
  ]);
  if (prods.error || links.error || opts.error) return { ok: false, message: "Kunne ikke hente menyen." };

  let subtotal = 0;
  let vat = 0;
  const lines = [];
  for (const it of items) {
    const p = prods.data.find((x) => x.id === it.product_id);
    if (!p || p.kind !== "product" || !p.is_active) return { ok: false, message: "En av varene finnes ikke lenger i menyen." };
    if (p.is_sold_out) return { ok: false, message: `${p.name} er utsolgt.` };
    const allowed = links.data.filter((l) => l.product_id === p.id).map((l) => l.option_group_id);
    const chosen = it.option_ids.map((oid) => opts.data.find((o) => o.id === oid));
    if (chosen.some((o) => !o || !allowed.includes(o.option_group_id))) return { ok: false, message: `Ugyldig tilvalg på ${p.name}.` };
    if (chosen.some((o) => o!.is_sold_out)) return { ok: false, message: `Et tilvalg på ${p.name} er utsolgt.` };

    const unit = p.price_ore + chosen.reduce((s, o) => s + o!.price_delta_ore, 0);
    const g = p.goods_groups;
    const rate = !g ? 1500 : input.delivery_type === "eat_in" ? g.vat_eat_in_bp : input.delivery_type === "delivery" ? g.vat_delivery_bp : g.vat_takeaway_bp;
    const total = unit * it.quantity;
    subtotal += total;
    vat += Math.round((total * rate) / (10000 + rate));
    lines.push({
      product_id: p.id,
      name: p.name,
      quantity: it.quantity,
      unit_price_ore: unit,
      vat_rate_bp: rate,
      total_ore: total,
      options: chosen.map((o) => ({ group: o!.option_groups?.name ?? "", name: o!.name, price_delta_ore: o!.price_delta_ore })),
    });
  }

  const { data: order, error } = await ctx.supabase
    .from("orders")
    .insert({
      location_id: ctx.locationId,
      channel: input.channel,
      delivery_type: input.delivery_type,
      customer_name: input.customer_name.trim() || null,
      customer_phone: phone ? (phone.length === 8 ? `47${phone}` : phone) : null,
      delivery_address: input.delivery_type === "delivery" ? input.delivery_address.trim() : null,
      note: input.note.trim() || null,
      requested_at: input.requested_at,
      subtotal_ore: subtotal,
      vat_ore: vat,
      total_ore: subtotal,
      payment_status: input.channel === "invoice" ? "unpaid" : "paid",
      payment_method: input.channel === "invoice" ? "invoice" : "card",
    })
    .select("id, order_number")
    .single();
  if (error) return { ok: false, message: "Kunne ikke opprette ordren." };

  const { error: itemsError } = await ctx.supabase.from("order_items").insert(lines.map((l) => ({ ...l, order_id: order.id, location_id: ctx.locationId })));
  if (itemsError) {
    await ctx.supabase.from("orders").update({ needs_follow_up: true, note: "Ordrelinjene ble ikke lagret" }).eq("id", order.id);
    return { ok: false, message: "Ordren ble opprettet, men linjene kunne ikke lagres. Den er merket for oppfølging." };
  }
  refresh();
  return { ok: true, message: `Ordre #${order.order_number} er opprettet.`, orderNumber: order.order_number };
}
