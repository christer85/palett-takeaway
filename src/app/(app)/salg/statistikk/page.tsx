import { getPrefs } from "@/lib/i18n/server";
import { getAccess } from "@/lib/locations";
import { getStats } from "@/lib/data/stats";
import { PERIODS, periodRange, type PeriodKey } from "@/lib/period";
import { CHANNEL_LABEL, type SalesChannel } from "@/lib/orders";
import { StatsView } from "./StatsView";

export const metadata = { title: "Statistikk" };

export default async function StatsPage({ searchParams }: PageProps<"/salg/statistikk">) {
  const sp = await searchParams;
  const key = (PERIODS.find((p) => p.key === sp.periode)?.key ?? "denne-uken") as PeriodKey;
  const channels = (typeof sp.kanal === "string" ? sp.kanal.split(",") : []).filter((c): c is SalesChannel => c in CHANNEL_LABEL);
  const range = periodRange(key);

  const { dict } = await getPrefs();
  const { current } = await getAccess();
  const [stats, prev] = await Promise.all([
    getStats(current!.id, range.from, range.to, channels),
    getStats(current!.id, range.prevFrom, range.prevTo, channels),
  ]);

  return <StatsView crumbs={[dict.nav.salg, dict.nav.statistikk]} period={key} range={range} channels={channels} stats={stats} prev={prev} />;
}
