"use client";

import { useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowDownRight, ArrowUpRight, BarChart3, Info } from "lucide-react";
import type { Stats } from "@/lib/data/stats";
import { CHANNEL_LABEL, DELIVERY_LABEL, type SalesChannel } from "@/lib/orders";
import { PERIODS, shortDay, type PeriodKey } from "@/lib/period";
import { addDays, formatKr } from "@/lib/format";
import { PageHeader } from "@/components/shell/PageHeader";
import { Card, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { BarChart, GroupedBarChart, ShareBars } from "@/components/charts/Charts";

type Props = {
  crumbs: string[];
  period: PeriodKey;
  range: { from: string; to: string; days: number };
  channels: SalesChannel[];
  stats: Stats;
  prev: Stats;
};

const kr0 = (ore: number) => formatKr(Math.round(ore / 100) * 100);
const axisKr = (ore: number) => (ore >= 100000 ? `${new Intl.NumberFormat("nb-NO").format(Math.round(ore / 100000))}k` : `${Math.round(ore / 100)}`);

function Delta({ now, before }: { now: number; before: number }) {
  if (!before) return <span className="text-[12px] text-muted">Ingen sammenligning</span>;
  const pct = Math.round(((now - before) / before) * 100);
  const up = pct >= 0;
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-[12px] font-medium tabular", up ? "text-ok-fg" : "text-crit-fg")}>
      {up ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
      {up ? "+" : ""}
      {pct} % <span className="font-normal text-muted">mot forrige periode</span>
    </span>
  );
}

export function StatsView({ crumbs, period, range, channels, stats, prev }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, start] = useTransition();

  const go = (p: PeriodKey, ch: SalesChannel[]) => {
    const sp = new URLSearchParams();
    if (p !== "denne-uken") sp.set("periode", p);
    if (ch.length) sp.set("kanal", ch.join(","));
    start(() => router.replace(`${pathname}${sp.size ? `?${sp}` : ""}`));
  };
  const toggle = (c: SalesChannel) => go(period, channels.includes(c) ? channels.filter((x) => x !== c) : [...channels, c]);

  const t = stats.totals;
  const avg = t.orders ? Math.round(t.sales / t.orders) : 0;
  const prevAvg = prev.totals.orders ? Math.round(prev.totals.sales / prev.totals.orders) : 0;
  const singleDay = range.days === 1;
  const hours = stats.by_hour.filter((h) => h.hour >= 9 && h.hour <= 22);
  const empty = t.orders === 0;
  const periodText = singleDay ? shortDay(range.from) : `${shortDay(range.from)} – ${shortDay(addDays(range.to, -1))}`;

  return (
    <>
      <PageHeader
        crumbs={crumbs}
        actions={
          <select
            aria-label="Periode"
            value={period}
            onChange={(e) => go(e.target.value as PeriodKey, channels)}
            className={cn(inputClass.replace("w-full", "w-auto"), "h-9 pr-8 text-[13px] font-medium")}
          >
            {PERIODS.map((p) => (
              <option key={p.key} value={p.key}>{p.label}</option>
            ))}
          </select>
        }
      />

      <div className={cn("space-y-4 p-4 sm:p-6 lg:p-8", pending && "opacity-60 transition-opacity")}>
        {/* Kanalfilter */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[13px] text-muted">Kanal:</span>
          <button onClick={() => go(period, [])} aria-pressed={channels.length === 0} className={cn("h-8 rounded-full border px-3 text-[13px]", channels.length === 0 ? "border-accent bg-ok-bg text-ok-fg" : "border-line bg-card text-muted hover:text-ink")}>
            Alle
          </button>
          {(Object.keys(CHANNEL_LABEL) as SalesChannel[]).map((c) => (
            <button key={c} onClick={() => toggle(c)} aria-pressed={channels.includes(c)} className={cn("h-8 rounded-full border px-3 text-[13px]", channels.includes(c) ? "border-accent bg-ok-bg text-ok-fg" : "border-line bg-card text-muted hover:text-ink")}>
              {CHANNEL_LABEL[c]}
            </button>
          ))}
          <span className="ml-auto text-[13px] text-muted">{periodText}</span>
        </div>

        {/* Nøkkeltall */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "Salg", value: formatKr(t.sales), now: t.sales, before: prev.totals.sales },
            { label: "Ordrer", value: String(t.orders), now: t.orders, before: prev.totals.orders },
            { label: "Snitt per ordre", value: formatKr(avg), now: avg, before: prevAvg },
            { label: "Tips", value: formatKr(t.tips), now: t.tips, before: prev.totals.tips },
          ].map((k) => (
            <Card key={k.label} className="p-5">
              <p className="text-[13px] text-muted">{k.label}</p>
              {pending ? <Skeleton className="mt-2 h-7 w-28" /> : <p className="mt-1 text-2xl font-semibold tracking-tight text-ink tabular">{k.value}</p>}
              <div className="mt-1.5"><Delta now={k.now} before={k.before} /></div>
            </Card>
          ))}
        </div>
        <p className="flex items-center gap-1.5 text-[12px] text-muted">
          <Info className="size-3.5" /> Salg er inkl. mva., uten tips.
          {stats.cancelled.orders > 0 && ` ${stats.cancelled.orders} kansellerte ordrer (${formatKr(stats.cancelled.amount)}) er ikke tatt med.`}
        </p>

        {empty ? (
          <Card className="p-0">
            <EmptyState icon={BarChart3} title="Ingen salg i perioden" text="Velg en annen periode eller flere kanaler." />
          </Card>
        ) : (
          <>
            <div className="grid gap-4 xl:grid-cols-3">
              <Card className="xl:col-span-2">
                <CardTitle>{singleDay ? "Salg per time" : "Utvikling i perioden"}</CardTitle>
                <div className="mt-4">
                  {singleDay ? (
                    <BarChart
                      label="Salg per time"
                      data={hours.map((h) => ({ label: String(h.hour).padStart(2, "0"), value: h.sales, detail: `${h.ordered} ordrer` }))}
                      format={kr0}
                      axisFormat={axisKr}
                    />
                  ) : (
                    <BarChart
                      label="Salg per dag"
                      data={stats.by_day.map((d) => ({ label: shortDay(d.day).replace(/^\S+ /, ""), value: d.sales, detail: `${shortDay(d.day)} · ${d.orders} ordrer` }))}
                      format={kr0}
                      axisFormat={axisKr}
                      labelEvery={stats.by_day.length > 16 ? Math.ceil(stats.by_day.length / 10) : 1}
                    />
                  )}
                </div>
              </Card>
              <Card>
                <CardTitle>Andel per kanal</CardTitle>
                <div className="mt-4">
                  <ShareBars format={kr0} rows={stats.by_channel.map((c) => ({ label: CHANNEL_LABEL[c.channel], value: c.sales, sub: `${c.orders} ordrer` }))} />
                </div>
              </Card>
            </div>

            <div className="grid gap-4 xl:grid-cols-3">
              <Card className="xl:col-span-2">
                <CardTitle>Travle timer</CardTitle>
                <p className="mt-1 text-[13px] text-muted">Antall ordrer etter når de ble bestilt og når gjesten ønsket maten.</p>
                <div className="mt-4">
                  <GroupedBarChart
                    label="Ordrer per time, bestilt og ønsket tid"
                    series={["Bestilt", "Ønsket tid"]}
                    data={hours.map((h) => ({ label: String(h.hour).padStart(2, "0"), a: h.ordered, b: h.requested }))}
                  />
                </div>
              </Card>
              <Card>
                <CardTitle>Leveringstype</CardTitle>
                <div className="mt-4">
                  <ShareBars format={kr0} rows={stats.by_delivery.map((d) => ({ label: DELIVERY_LABEL[d.delivery_type], value: d.sales, sub: `${d.orders} ordrer` }))} />
                </div>
              </Card>
            </div>

            <Card className="p-0">
              <div className="px-6 pt-6 pb-3">
                <CardTitle>Solgte produkter</CardTitle>
              </div>
              <table className="w-full text-sm">
                <thead className="border-y border-line bg-card-muted text-left text-[13px] text-muted">
                  <tr>
                    <th className="px-6 py-2.5 font-medium">Produkt</th>
                    <th className="px-4 py-2.5 text-right font-medium">Antall</th>
                    <th className="px-6 py-2.5 text-right font-medium">Salg</th>
                    <th className="hidden w-1/3 px-6 py-2.5 font-medium sm:table-cell"><span className="sr-only">Andel</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {stats.products.map((p) => {
                    const maxQ = stats.products[0]?.quantity || 1;
                    return (
                      <tr key={p.name}>
                        <td className="px-6 py-2.5 text-ink">{p.name}</td>
                        <td className="px-4 py-2.5 text-right text-ink tabular">{p.quantity}</td>
                        <td className="px-6 py-2.5 text-right text-ink tabular">{formatKr(p.sales)}</td>
                        <td className="hidden px-6 py-2.5 sm:table-cell">
                          <div className="h-1.5 rounded-full bg-card-muted">
                            <div className="h-1.5 rounded-full bg-chart-1" style={{ width: `${(p.quantity / maxQ) * 100}%` }} />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Card>
          </>
        )}
      </div>
    </>
  );
}
