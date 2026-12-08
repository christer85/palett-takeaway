import { getPrefs } from "@/lib/i18n/server";
import { getAccess } from "@/lib/locations";
import { getRefunds, getStats, getTillDays } from "@/lib/data/stats";
import { mondayOf, mondayOfWeekKey } from "@/lib/period";
import { addDays, osloDateString } from "@/lib/format";
import { SettlementView } from "./SettlementView";
import { isManagerRole } from "@/lib/roles";

export const metadata = { title: "Oppgjør" };

export default async function SettlementPage({ searchParams }: PageProps<"/salg/oppgjor">) {
  const sp = await searchParams;
  const thisMonday = mondayOf(osloDateString());
  // Standard: forrige hele uke (den som skal gjøres opp)
  const monday = (typeof sp.uke === "string" && mondayOfWeekKey(sp.uke)) || addDays(thisMonday, -7);
  const to = addDays(monday, 7);

  const { dict } = await getPrefs();
  const { current } = await getAccess();
  const [online, all, refunds, tillDays] = await Promise.all([
    getStats(current!.id, monday, to, ["web"]),
    getStats(current!.id, monday, to),
    getRefunds(current!.id, monday, to),
    getTillDays(current!.id, monday, to),
  ]);

  return (
    <SettlementView
      crumbs={[dict.nav.salg, dict.nav.oppgjor]}
      monday={monday}
      thisMonday={thisMonday}
      online={online}
      all={all}
      refunds={refunds}
      tillDays={tillDays}
      canExport={isManagerRole(current!.role)}
    />
  );
}
