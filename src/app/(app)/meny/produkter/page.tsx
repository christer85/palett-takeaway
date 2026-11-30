import { getPrefs } from "@/lib/i18n/server";
import { getAccess } from "@/lib/locations";
import { getMenu } from "@/lib/data/menu";
import { MenuEditor } from "./MenuEditor";

export const metadata = { title: "Produkter" };

export default async function ProductsPage() {
  const { dict } = await getPrefs();
  const { current } = await getAccess();
  const menu = await getMenu(current!.id);
  return <MenuEditor menu={menu} canEdit={current!.role !== "employee"} crumbs={[dict.nav.meny, dict.nav.produkter]} />;
}
