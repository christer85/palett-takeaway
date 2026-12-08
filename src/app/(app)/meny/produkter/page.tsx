import { getPrefs } from "@/lib/i18n/server";
import { getAccess } from "@/lib/locations";
import { getMenu } from "@/lib/data/menu";
import { MenuEditor } from "./MenuEditor";
import { isManagerRole } from "@/lib/roles";

export const metadata = { title: "Produkter" };

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ produkt?: string }> }) {
  const { produkt } = await searchParams;
  const { dict } = await getPrefs();
  const { current } = await getAccess();
  const menu = await getMenu(current!.id);
  return <MenuEditor menu={menu} canEdit={isManagerRole(current!.role)} crumbs={[dict.nav.meny, dict.nav.produkter]} initialProductId={produkt} />;
}
