import { getPrefs } from "@/lib/i18n/server";
import { getAccess } from "@/lib/locations";
import { getActiveOrders } from "@/lib/data/orders";
import { KitchenBoard } from "./KitchenBoard";

export const metadata = { title: "Pågående" };

export default async function InProgressPage() {
  const { dict } = await getPrefs();
  const { current } = await getAccess();
  const orders = await getActiveOrders(current!.id);
  return <KitchenBoard crumbs={[dict.nav.salg, dict.nav.pagaende]} initial={orders} locationId={current!.id} />;
}
