import "server-only";
import { createClient } from "@/lib/supabase/server";

/** Sjekker om nettbestilling kan publiseres. Returnerer liste over det som mangler. */
export async function webReadiness(locationId: string) {
  const supabase = await createClient();
  const [products, hours, settings] = await Promise.all([
    supabase.from("products").select("id", { count: "exact", head: true }).eq("location_id", locationId).eq("kind", "product").eq("is_active", true).eq("sell_online", true),
    supabase.from("opening_hours").select("weekday").eq("location_id", locationId).eq("is_closed", false),
    supabase.from("settings").select("pay_in_store, pay_online, online_payment_status").eq("location_id", locationId).maybeSingle(),
  ]);
  const missing: { text: string; href: string }[] = [];
  if (!products.count) missing.push({ text: "Ingen retter er til salgs på nett", href: "/meny/produkter" });
  if (!hours.data?.length) missing.push({ text: "Åpningstider er ikke satt", href: "/innstillinger/butikk" });
  const s = settings.data;
  const canPay = !!s && (s.pay_in_store || (s.pay_online && s.online_payment_status === "connected"));
  if (!canPay) missing.push({ text: "Ingen betalingsmåte for nettbestilling", href: "/innstillinger/betaling" });
  return { missing, onlineProducts: products.count ?? 0 };
}
