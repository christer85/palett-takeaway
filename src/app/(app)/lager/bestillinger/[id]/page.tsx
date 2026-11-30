import { notFound } from "next/navigation";
import { getPrefs } from "@/lib/i18n/server";
import { getAccess } from "@/lib/locations";
import { getCatalog, getPurchaseOrder, getStockContext } from "@/lib/data/stock";
import { userNames } from "@/lib/data/ik";
import { OrderDetail } from "./OrderDetail";

export const metadata = { title: "Bestilling" };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { dict } = await getPrefs();
  const ctx = await getStockContext();
  const [po, catalog, access] = await Promise.all([getPurchaseOrder(ctx, id), getCatalog(ctx), getAccess()]);
  if (!po) notFound();
  const names = await userNames([po.created_by, po.sent_by, ...po.receiptLog.map((r) => r.created_by)]);
  return (
    <OrderDetail
      crumbs={[dict.nav.lager, dict.nav.bestillinger, `#${po.number}`]}
      po={po}
      items={catalog.items.filter((i) => i.is_active).map((i) => ({ id: i.id, name: i.name, article_no: i.article_no, supplier_id: i.supplier_id, supplier_article_no: i.supplier_article_no, order_unit_name: i.order_unit_name, order_unit_factor: i.order_unit_factor, base_unit: i.base_unit, price_ore: i.price_ore }))}
      names={names}
      sender={access.name || access.email}
      isManager={ctx.isManager}
      isAdmin={ctx.isAdmin}
    />
  );
}
