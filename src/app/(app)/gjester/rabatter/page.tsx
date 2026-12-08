import { getPrefs } from "@/lib/i18n/server";
import { getAccess } from "@/lib/locations";
import { createClient } from "@/lib/supabase/server";
import { DiscountsView } from "./DiscountsView";
import { isManagerRole } from "@/lib/roles";

export const metadata = { title: "Rabatter" };

export default async function DiscountsPage() {
  const { dict } = await getPrefs();
  const { current } = await getAccess();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("discounts")
    .select("id, name, kind, value, code, valid_from, valid_to, is_active, usage_count, usage_limit, channels, min_order_ore, created_at")
    .eq("location_id", current!.id)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Kunne ikke hente rabatter: ${error.message}`);
  return <DiscountsView crumbs={[dict.nav.gjester, dict.nav.rabatter]} discounts={data ?? []} canEdit={isManagerRole(current!.role)} />;
}
