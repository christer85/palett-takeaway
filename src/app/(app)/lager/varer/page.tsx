import { getPrefs } from "@/lib/i18n/server";
import { getCatalog, getStockContext } from "@/lib/data/stock";
import { ItemsView } from "./ItemsView";

export const metadata = { title: "Varer" };

export default async function ItemsPage({ searchParams }: { searchParams: Promise<{ vare?: string; ny?: string }> }) {
  const sp = await searchParams;
  const { dict } = await getPrefs();
  const ctx = await getStockContext();
  const catalog = await getCatalog(ctx);
  return (
    <ItemsView
      crumbs={[dict.nav.lager, dict.nav.varer]}
      catalog={catalog}
      isAdmin={ctx.isAdmin}
      isManager={ctx.isManager}
      openId={sp.vare ?? null}
      startNew={sp.ny === "1"}
    />
  );
}
