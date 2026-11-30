import { getPrefs } from "@/lib/i18n/server";
import { PlatformPage } from "../platform";

export const metadata = { title: "Wolt" };

export default async function WoltPage() {
  const { dict } = await getPrefs();
  return <PlatformPage kind="wolt" crumbs={[dict.nav.kanaler, dict.nav.wolt]} />;
}
