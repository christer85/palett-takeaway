import { getPrefs } from "@/lib/i18n/server";
import { getCatalog, getPurchaseOrders, getStockContext } from "@/lib/data/stock";
import { OrdersView } from "./OrdersView";

export const metadata = { title: "Bestillinger" };

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ ny?: string; leverandor?: string }> }) {
  const sp = await searchParams;
  const { dict } = await getPrefs();
  const ctx = await getStockContext();
  const [orders, catalog] = await Promise.all([getPurchaseOrders(ctx), getCatalog(ctx)]);
  return (
    <OrdersView
      crumbs={[dict.nav.lager, dict.nav.bestillinger]}
      orders={orders}
      suppliers={catalog.suppliers.filter((s) => s.is_supplier && s.is_active)}
      itemCount={Object.fromEntries(catalog.suppliers.map((s) => [s.id, catalog.items.filter((i) => i.is_active && i.supplier_id === s.id).length]))}
      isManager={ctx.isManager}
      startNew={sp.ny === "1"}
      supplierFilter={sp.leverandor ?? null}
    />
  );
}
