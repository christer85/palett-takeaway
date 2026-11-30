import { getPrefs } from "@/lib/i18n/server";
import { getAccess } from "@/lib/locations";
import { getMenu } from "@/lib/data/menu";
import { GoodsGroups } from "./GoodsGroups";

export const metadata = { title: "Varegrupper" };

export default async function GoodsGroupsPage() {
  const { dict } = await getPrefs();
  const { current } = await getAccess();
  const menu = await getMenu(current!.id);
  return <GoodsGroups menu={menu} canEdit={current!.role !== "employee"} crumbs={[dict.nav.meny, dict.nav.varegrupper]} />;
}
