import "server-only";
import { createClient } from "@/lib/supabase/server";
import { osloTodayRange } from "@/lib/format";

/** Alt Hjem og Innstillinger → Butikk trenger om ett sted. RLS sørger for at bare egne steder kan leses. */
export async function getStore(locationId: string) {

  const supabase = await createClient();
  const [loc, settings, hours, products, tills] = await Promise.all([
    supabase
      .from("locations")
      .select("id, name, slug, street, postal_code, city, phone, email, web_url, logo_url")
      .eq("id", locationId)
      .single(),
    supabase.from("settings").select("company_name, org_number, online_payment_status").eq("location_id", locationId).maybeSingle(),
    supabase.from("opening_hours").select("weekday, is_closed, opens_at, closes_at").eq("location_id", locationId).order("weekday"),
    supabase.from("products").select("id", { count: "exact", head: true }).eq("location_id", locationId).eq("kind", "product").eq("is_active", true),
    supabase.from("tills").select("id, name, status").eq("location_id", locationId),
  ]);
  if (loc.error) throw new Error(`Kunne ikke hente stedet: ${loc.error.message}`);

  return {
    location: loc.data,
    settings: settings.data ?? { company_name: null, org_number: null, online_payment_status: "not_connected" },
    hours: hours.data ?? [],
    productCount: products.count ?? 0,
    tills: tills.data ?? [],
  };
}

export type Store = Awaited<ReturnType<typeof getStore>>;

/** Dagens nøkkeltall (Oslo-døgn). Salg er inkl. mva., uten tips, og uten kansellerte ordrer. */
export async function getTodayFigures(locationId: string) {
  const supabase = await createClient();
  const { start, end } = osloTodayRange();
  const { data, error } = await supabase
    .from("orders")
    .select("total_ore, status")
    .eq("location_id", locationId)
    .gte("created_at", start)
    .lt("created_at", end);
  if (error) throw new Error(`Kunne ikke hente ordrer: ${error.message}`);

  const valid = (data ?? []).filter((o) => o.status !== "cancelled");
  const sales = valid.reduce((s, o) => s + o.total_ore, 0);
  return {
    sales,
    orders: valid.length,
    average: valid.length ? Math.round(sales / valid.length) : 0,
    waiting: valid.filter((o) => o.status === "new" || o.status === "in_progress" || o.status === "ready").length,
  };
}
