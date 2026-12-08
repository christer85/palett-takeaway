import { getPrefs } from "@/lib/i18n/server";
import { getAccess } from "@/lib/locations";
import { getMenu } from "@/lib/data/menu";
import type { Nutrition } from "@/lib/allergens";
import { AllergenView, type AllergenRow } from "./AllergenView";
import { isManagerRole } from "@/lib/roles";

export const metadata = { title: "Allergener" };

export default async function AllergensPage() {
  const { dict } = await getPrefs();
  const { current } = await getAccess();
  const menu = await getMenu(current!.id);

  const optionsByProduct = new Map<
    string,
    { name: string; group: string; allergens: string[] }[]
  >();
  for (const link of menu.productOptionGroups) {
    const group = menu.optionGroups.find((g) => g.id === link.option_group_id);
    if (!group) continue;
    const list = optionsByProduct.get(link.product_id) ?? [];
    for (const o of group.options)
      if (o.allergens?.length)
        list.push({ name: o.name, group: group.name, allergens: o.allergens });
    optionsByProduct.set(link.product_id, list);
  }

  const categoryOrder = new Map(menu.categories.map((c, i) => [c.id, i]));
  const rows: AllergenRow[] = menu.products
    // Bare retter (ikke overskrifter), og bare aktive – samme utvalg som tilsynsrapporten
    .filter((p) => p.is_active && p.kind === "product")
    .sort(
      (a, b) =>
        (categoryOrder.get(a.category_id) ?? 0) -
          (categoryOrder.get(b.category_id) ?? 0) ||
        a.sort_order - b.sort_order,
    )
    .map((p) => ({
      id: p.id,
      name: p.name,
      categoryId: p.category_id,
      allergens: p.allergens,
      mayContain: p.may_contain ?? [],
      options: optionsByProduct.get(p.id) ?? [],
      nutrition: (p.nutrition as Nutrition | null) ?? null,
      portionG: p.portion_g,
      checkedAt: p.allergens_checked_at,
    }));

  return (
    <AllergenView
      crumbs={[dict.nav.internkontroll, dict.nav.allergener]}
      rows={rows}
      categories={menu.categories
        .filter((c) => rows.some((r) => r.categoryId === c.id))
        .map((c) => ({ id: c.id, name: c.name }))}
      storeName={current!.name}
      canEdit={isManagerRole(current!.role)}
    />
  );
}
