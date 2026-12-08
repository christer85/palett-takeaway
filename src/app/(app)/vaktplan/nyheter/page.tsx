import { getPrefs } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { getStaffContext } from "@/lib/data/staff";
import { NewsAdmin } from "./NewsAdmin";

export const metadata = { title: "Nyheter" };

export default async function NewsPage() {
  const { dict } = await getPrefs();
  const ctx = await getStaffContext();
  const supabase = await createClient();
  const [{ data }, reads] = await Promise.all([
    supabase.from("news_posts").select("id, title, body, department_id, is_pinned, published_at").eq("location_id", ctx.locationId).order("is_pinned", { ascending: false }).order("published_at", { ascending: false }),
    // RLS: ledere ser alle på stedet, andre bare sine egne
    supabase.from("news_reads").select("news_id, user_id").eq("location_id", ctx.locationId),
  ]);
  return <NewsAdmin crumbs={[dict.nav.vaktplan, dict.nav.nyheter]} ctx={ctx} news={data ?? []} reads={reads.data ?? []} />;
}
