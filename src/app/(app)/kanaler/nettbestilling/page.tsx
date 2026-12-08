import { getPrefs } from "@/lib/i18n/server";
import { getAccess } from "@/lib/locations";
import { createClient } from "@/lib/supabase/server";
import { getStore } from "@/lib/data/store";
import { getStats } from "@/lib/data/stats";
import { webReadiness } from "@/lib/data/channels";
import { webSettings } from "@/lib/channels";
import { addDays, osloDateString } from "@/lib/format";
import { WebChannelView } from "./WebChannelView";
import { isManagerRole } from "@/lib/roles";

export const metadata = { title: "Nettbestilling" };

export default async function WebChannelPage() {
  const { dict, lang } = await getPrefs();
  const { current } = await getAccess();
  const loc = current!.id;
  const supabase = await createClient();
  const today = osloDateString();
  const [channel, readiness, store, stats, cats, prods] = await Promise.all([
    supabase.from("channels").select("status, guest_message, settings, published_at").eq("location_id", loc).eq("kind", "web").maybeSingle(),
    webReadiness(loc),
    getStore(loc),
    getStats(loc, addDays(today, -29), addDays(today, 1), ["web"]),
    supabase.from("categories").select("id, name, sort_order, is_visible").eq("location_id", loc).eq("is_visible", true).order("sort_order"),
    supabase
      .from("products")
      .select("id, category_id, kind, name, description, price_ore, image_url, is_sold_out, allow_pickup, allow_delivery")
      .eq("location_id", loc)
      .eq("is_active", true)
      .eq("sell_online", true)
      .order("sort_order"),
  ]);

  return (
    <WebChannelView
      crumbs={[dict.nav.kanaler, dict.nav.nettbestilling]}
      lang={lang}
      canEdit={isManagerRole(current!.role)}
      status={channel.data?.status ?? "unpublished"}
      publishedAt={channel.data?.published_at ?? null}
      guestMessage={channel.data?.guest_message ?? ""}
      settings={webSettings(channel.data?.settings)}
      missing={readiness.missing}
      store={{ name: store.location.name, logo: store.location.logo_url, hours: store.hours }}
      stats={{ sales: stats.totals.sales, orders: stats.totals.orders }}
      menu={(cats.data ?? []).map((c) => ({ ...c, products: (prods.data ?? []).filter((p) => p.category_id === c.id) })).filter((c) => c.products.some((p) => p.kind === "product"))}
    />
  );
}
