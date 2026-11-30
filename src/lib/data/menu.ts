import "server-only";
import { createClient } from "@/lib/supabase/server";

/** Hele menyen for ett sted: kategorier, produkter, varegrupper og tilvalg. */
export async function getMenu(locationId: string) {
  const supabase = await createClient();
  const [cats, prods, groups, ogs, opts, links] = await Promise.all([
    supabase.from("categories").select("id, name, description, sort_order, is_visible").eq("location_id", locationId).order("sort_order"),
    supabase
      .from("products")
      .select("id, category_id, goods_group_id, kind, name, description, price_ore, image_url, sell_pos, sell_online, allow_pickup, allow_delivery, available_from, available_to, is_sold_out, is_active, sort_order, allergens, may_contain, nutrition, portion_g, allergens_checked_at")
      .eq("location_id", locationId)
      .order("sort_order"),
    supabase.from("goods_groups").select("id, name, vat_takeaway_bp, vat_eat_in_bp, vat_delivery_bp, sort_order").eq("location_id", locationId).order("sort_order"),
    supabase.from("option_groups").select("id, name, min_select, max_select, sort_order").eq("location_id", locationId).order("sort_order"),
    supabase.from("product_options").select("id, option_group_id, name, price_delta_ore, is_default, is_sold_out, sort_order, allergens").eq("location_id", locationId).order("sort_order"),
    supabase.from("product_option_groups").select("product_id, option_group_id, sort_order").eq("location_id", locationId),
  ]);
  for (const r of [cats, prods, groups, ogs, opts, links]) if (r.error) throw new Error(`Kunne ikke hente menyen: ${r.error.message}`);

  return {
    categories: cats.data!,
    products: prods.data!,
    goodsGroups: groups.data!,
    optionGroups: ogs.data!.map((g) => ({ ...g, options: opts.data!.filter((o) => o.option_group_id === g.id) })),
    productOptionGroups: links.data!,
  };
}

export type Menu = Awaited<ReturnType<typeof getMenu>>;
export type MenuProduct = Menu["products"][number];
export type MenuCategory = Menu["categories"][number];
export type MenuOptionGroup = Menu["optionGroups"][number];
export type MenuGoodsGroup = Menu["goodsGroups"][number];
