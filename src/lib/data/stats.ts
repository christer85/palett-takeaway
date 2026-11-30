import "server-only";
import { createClient } from "@/lib/supabase/server";
import { toUtc } from "@/lib/period";
import type { DeliveryType, SalesChannel } from "@/lib/orders";

export type Stats = {
  totals: { sales: number; orders: number; tips: number; vat: number };
  cancelled: { orders: number; amount: number };
  by_channel: { channel: SalesChannel; sales: number; orders: number }[];
  by_delivery: { delivery_type: DeliveryType; sales: number; orders: number }[];
  by_day: { day: string; sales: number; orders: number; tips: number }[];
  by_hour: { hour: number; ordered: number; requested: number; sales: number }[];
  products: { name: string; quantity: number; sales: number }[];
  payments: { method: string; sales: number; orders: number }[];
};

/** Aggregater fra databasefunksjonen sales_stats (fra-dato inkl., til-dato eksl., Oslo). */
export async function getStats(locationId: string, from: string, to: string, channels?: SalesChannel[]): Promise<Stats> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("sales_stats", {
    loc: locationId,
    p_from: toUtc(from),
    p_to: toUtc(to),
    p_channels: channels && channels.length ? channels : undefined,
  });
  if (error) throw new Error(`Kunne ikke hente statistikk: ${error.message}`);
  return data as unknown as Stats;
}

/** Kansellerte nettordrer (refusjoner) i en periode, til oppgjøret. */
export async function getRefunds(locationId: string, from: string, to: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select("id, order_number, created_at, total_ore, payment_status")
    .eq("location_id", locationId)
    .eq("channel", "web")
    .eq("status", "cancelled")
    .gte("created_at", toUtc(from))
    .lt("created_at", toUtc(to));
  if (error) throw new Error(`Kunne ikke hente refusjoner: ${error.message}`);
  return data;
}

export async function getTillDays(locationId: string, from: string, to: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("till_days")
    .select("id, business_date, z_number, cash_ore, card_ore, vipps_ore, total_ore, tills (name, status)")
    .eq("location_id", locationId)
    .gte("business_date", from)
    .lt("business_date", to)
    .order("business_date");
  if (error) throw new Error(`Kunne ikke hente kassedager: ${error.message}`);
  return data;
}
