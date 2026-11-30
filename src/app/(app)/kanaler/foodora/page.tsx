import { getPrefs } from "@/lib/i18n/server";
import { PlatformPage } from "../platform";

export const metadata = { title: "Foodora" };

export default async function FoodoraPage() {
  const { dict } = await getPrefs();
  return <PlatformPage kind="foodora" crumbs={[dict.nav.kanaler, dict.nav.foodora]} />;
}
