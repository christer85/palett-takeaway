import { getPrefs } from "@/lib/i18n/server";
import { getCatalog, getStockContext } from "@/lib/data/stock";
import { SuppliersView } from "./SuppliersView";

export const metadata = { title: "Leverandører" };

export default async function SuppliersPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const sp = await searchParams;
  const { dict } = await getPrefs();
  const ctx = await getStockContext();
  const catalog = await getCatalog(ctx);
  return <SuppliersView crumbs={[dict.nav.lager, dict.nav.leverandorer]} catalog={catalog} isAdmin={ctx.isAdmin} openId={sp.id ?? null} />;
}
