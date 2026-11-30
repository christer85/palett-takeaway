import { getPrefs } from "@/lib/i18n/server";
import { getAccess } from "@/lib/locations";
import { getFollowUpCount, getOrders } from "@/lib/data/orders";
import { getMenu } from "@/lib/data/menu";
import { osloDateString } from "@/lib/format";
import { OrdersView } from "./OrdersView";

export const metadata = { title: "Ordrer" };

export default async function OrdersPage({ searchParams }: PageProps<"/salg/ordrer">) {
  const sp = await searchParams;
  const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(str(sp.dato) ?? "") ? str(sp.dato)! : osloDateString();
  const q = str(sp.q)?.trim() || undefined;
  const followUp = str(sp.oppfolging) === "1";

  const { dict } = await getPrefs();
  const { current } = await getAccess();
  const [orders, followUpCount, menu] = await Promise.all([
    getOrders({ locationId: current!.id, date, q, followUp }),
    getFollowUpCount(current!.id),
    getMenu(current!.id),
  ]);

  return (
    <OrdersView
      crumbs={[dict.nav.salg, dict.nav.ordrer]}
      orders={orders}
      date={date}
      q={q ?? ""}
      followUp={followUp}
      followUpCount={followUpCount}
      menu={menu}
    />
  );
}
