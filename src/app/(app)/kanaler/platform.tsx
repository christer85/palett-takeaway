import { getAccess } from "@/lib/locations";
import { createClient } from "@/lib/supabase/server";
import { getStats } from "@/lib/data/stats";
import { addDays, osloDateString } from "@/lib/format";
import { PlatformView } from "./PlatformView";
import { isManagerRole } from "@/lib/roles";

/** Felles serverdel for Wolt og Foodora. */
export async function PlatformPage({ kind, crumbs }: { kind: "wolt" | "foodora"; crumbs: string[] }) {
  const { current } = await getAccess();
  const loc = current!.id;
  const supabase = await createClient();
  const today = osloDateString();
  const [channel, stats, products] = await Promise.all([
    supabase.from("channels").select("status, settings, external_id").eq("location_id", loc).eq("kind", kind).maybeSingle(),
    getStats(loc, addDays(today, -29), addDays(today, 1), [kind]),
    supabase.from("products").select("id", { count: "exact", head: true }).eq("location_id", loc).eq("kind", "product").eq("is_active", true).eq("sell_online", true),
  ]);
  const settings = (channel.data?.settings ?? {}) as { requested_at?: string; contact?: string };
  return (
    <PlatformView
      kind={kind}
      crumbs={crumbs}
      canEdit={isManagerRole(current!.role)}
      connected={channel.data?.status === "connected" || channel.data?.status === "published"}
      requestedAt={settings.requested_at ?? null}
      contact={settings.contact ?? ""}
      stats={{ sales: stats.totals.sales, orders: stats.totals.orders }}
      productCount={products.count ?? 0}
    />
  );
}
