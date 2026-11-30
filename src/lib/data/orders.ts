import "server-only";
import { createClient } from "@/lib/supabase/server";
import { osloMidnight } from "@/lib/format";

export const ORDER_LIST_FIELDS =
  "id, order_number, channel, delivery_type, status, customer_name, customer_phone, delivery_address, note, requested_at, accepted_at, ready_at, completed_at, cancelled_at, created_at, driver_name, driver_pickup_at, tracking_url, total_ore, tip_ore, payment_status, payment_method, needs_follow_up";

export type OrderQuery = { locationId: string; date?: string; q?: string; followUp?: boolean };

/** Ordrer for én dato (Oslo), et søk på ordrenummer/telefon eller alle som trenger oppfølging. */
export async function getOrders({ locationId, date, q, followUp }: OrderQuery) {
  const supabase = await createClient();
  let query = supabase.from("orders").select(ORDER_LIST_FIELDS).eq("location_id", locationId).order("created_at", { ascending: false }).limit(500);

  if (followUp) {
    query = query.eq("needs_follow_up", true);
  } else if (q) {
    const digits = q.replace(/\D/g, "");
    if (!digits) return [];
    // Ordrenummer er korte, telefonnummer lange
    query = digits.length <= 6 ? query.eq("order_number", Number(digits)) : query.ilike("customer_phone", `%${digits.slice(-8)}%`);
  } else if (date) {
    const [y, m, d] = date.split("-").map(Number);
    query = query.gte("created_at", osloMidnight(y, m, d).toISOString()).lt("created_at", osloMidnight(y, m, d + 1).toISOString());
  }
  const { data, error } = await query;
  if (error) throw new Error(`Kunne ikke hente ordrer: ${error.message}`);
  return data;
}

export type OrderRow = Awaited<ReturnType<typeof getOrders>>[number];

export async function getFollowUpCount(locationId: string) {
  const supabase = await createClient();
  const { count } = await supabase.from("orders").select("id", { count: "exact", head: true }).eq("location_id", locationId).eq("needs_follow_up", true);
  return count ?? 0;
}

/** Aktive ordrer til kjøkkentavla, med linjer. */
export async function getActiveOrders(locationId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select(`${ORDER_LIST_FIELDS}, order_items (id, name, quantity, options)`)
    .eq("location_id", locationId)
    .in("status", ["new", "in_progress", "ready"])
    .order("created_at");
  if (error) throw new Error(`Kunne ikke hente aktive ordrer: ${error.message}`);
  return data;
}

export type ActiveOrder = Awaited<ReturnType<typeof getActiveOrders>>[number];
