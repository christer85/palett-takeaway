import { getPrefs } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { getStockContext } from "@/lib/data/stock";
import { userNames } from "@/lib/data/ik";
import { CountsView } from "./CountsView";

export const metadata = { title: "Varetelling" };

export default async function CountsPage() {
  const { dict } = await getPrefs();
  const ctx = await getStockContext();
  const supabase = await createClient();
  const [counts, cats] = await Promise.all([
    supabase
      .from("stock_counts")
      .select("id, status, title, category_id, created_at, created_by, finished_at, finished_by, stock_count_lines (counted_qty, expected_qty)")
      .eq("location_id", ctx.locationId)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase.from("stock_categories").select("id, name").eq("organization_id", ctx.organizationId).order("sort_order").order("name"),
  ]);
  const rows = counts.data ?? [];
  const names = await userNames(rows.flatMap((c) => [c.created_by, c.finished_by]));
  return (
    <CountsView
      crumbs={[dict.nav.lager, dict.nav.varetelling]}
      categories={cats.data ?? []}
      counts={rows.map((c) => {
        const lines = c.stock_count_lines ?? [];
        return {
          id: c.id,
          status: c.status,
          title: c.title,
          category: cats.data?.find((x) => x.id === c.category_id)?.name ?? null,
          created_at: c.created_at,
          finished_at: c.finished_at,
          by: c.created_by ? (names[c.created_by] ?? "Ukjent") : "Ukjent",
          total: lines.length,
          counted: lines.filter((l) => l.counted_qty !== null).length,
          deviations: lines.filter((l) => l.counted_qty !== null && l.expected_qty !== null && Number(l.counted_qty) !== Number(l.expected_qty)).length,
        };
      })}
    />
  );
}
