import { notFound } from "next/navigation";
import { getPrefs } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { getOnHand, getStockContext } from "@/lib/data/stock";
import { userNames } from "@/lib/data/ik";
import { CountScreen } from "./CountScreen";

export const metadata = { title: "Varetelling" };

export default async function CountPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { dict } = await getPrefs();
  const ctx = await getStockContext();
  const supabase = await createClient();
  const { data: count } = await supabase
    .from("stock_counts")
    .select("id, status, title, created_at, created_by, finished_at, finished_by")
    .eq("id", id)
    .eq("location_id", ctx.locationId)
    .maybeSingle();
  if (!count) notFound();
  const [{ data: lines }, onHand, { data: cats }, { data: settings }] = await Promise.all([
    supabase
      .from("stock_count_lines")
      .select("id, item_id, counted_qty, expected_qty, counted_by, counted_at, stock_items (name, article_no, base_unit, order_unit_name, order_unit_factor, price_ore, category_id)")
      .eq("stock_count_id", id),
    getOnHand(ctx),
    supabase.from("stock_categories").select("id, name, sort_order").eq("organization_id", ctx.organizationId),
    supabase.from("stock_item_settings").select("item_id, shelf").eq("location_id", ctx.locationId),
  ]);
  const shelf = new Map((settings ?? []).map((s) => [s.item_id, s.shelf]));
  const catMap = new Map((cats ?? []).map((c) => [c.id, c]));
  const names = await userNames([count.created_by, count.finished_by, ...(lines ?? []).map((l) => l.counted_by)]);
  const rows = (lines ?? [])
    .map((l) => {
      const i = l.stock_items as unknown as { name: string; article_no: string | null; base_unit: string; order_unit_name: string; order_unit_factor: number; price_ore: number | null; category_id: string | null };
      const cat = i.category_id ? catMap.get(i.category_id) : undefined;
      return {
        id: l.id,
        item_id: l.item_id,
        name: i.name,
        article_no: i.article_no,
        base_unit: i.base_unit,
        order_unit_name: i.order_unit_name,
        order_unit_factor: Number(i.order_unit_factor),
        unit_cost: i.price_ore !== null ? i.price_ore / Number(i.order_unit_factor) : null,
        category: cat?.name ?? "Uten kategori",
        category_sort: cat?.sort_order ?? 9999,
        shelf: shelf.get(l.item_id) ?? null,
        counted: l.counted_qty === null ? null : Number(l.counted_qty),
        expected: l.expected_qty === null ? null : Number(l.expected_qty),
        current: onHand.get(l.item_id)?.qty ?? 0,
        counted_by: l.counted_by ? (names[l.counted_by] ?? null) : null,
      };
    })
    .sort((a, b) => a.category_sort - b.category_sort || a.category.localeCompare(b.category, "nb") || (a.shelf ?? "").localeCompare(b.shelf ?? "", "nb") || a.name.localeCompare(b.name, "nb"));

  return (
    <CountScreen
      crumbs={[dict.nav.lager, dict.nav.varetelling, count.title ?? "Telling"]}
      count={{
        id: count.id,
        status: count.status,
        title: count.title,
        created_at: count.created_at,
        finished_at: count.finished_at,
        created_by: count.created_by ? (names[count.created_by] ?? "Ukjent") : "Ukjent",
        finished_by: count.finished_by ? (names[count.finished_by] ?? "Ukjent") : null,
      }}
      lines={rows}
    />
  );
}
