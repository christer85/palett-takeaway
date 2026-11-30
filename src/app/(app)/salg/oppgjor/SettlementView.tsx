"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, FileDown, Landmark, Receipt } from "lucide-react";
import type { Stats } from "@/lib/data/stats";
import { CHANNEL_LABEL } from "@/lib/orders";
import { addDays, formatKr, osloDateString } from "@/lib/format";
import { shortDay, weekKey, weekLabel } from "@/lib/period";
import { PageHeader } from "@/components/shell/PageHeader";
import { Card, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { cn } from "@/components/ui/cn";

type Refund = { id: string; order_number: number; created_at: string; total_ore: number; payment_status: string };
type TillDay = { id: string; business_date: string; z_number: number | null; cash_ore: number; card_ore: number; vipps_ore: number; total_ore: number; tills: { name: string; status: string } | null };

type Props = {
  crumbs: string[];
  monday: string;
  thisMonday: string;
  online: Stats;
  all: Stats;
  refunds: Refund[];
  tillDays: TillDay[];
  canExport: boolean;
};

export function SettlementView({ crumbs, monday, thisMonday, online, all, refunds, tillDays, canExport }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, start] = useTransition();
  const [exportOpen, setExportOpen] = useState(false);
  const go = (m: string) => start(() => router.replace(`${pathname}?uke=${weekKey(m)}`));

  const refundByDay = (day: string) =>
    refunds.filter((r) => osloDateString(new Date(r.created_at)) === day).reduce((s, r) => s + r.total_ore, 0);
  const refundTotal = refunds.reduce((s, r) => s + r.total_ore, 0);
  const gross = online.totals.sales + refundTotal; // innbetalt før refusjon
  const payout = online.totals.sales + online.totals.tips;
  const inProgress = monday === thisMonday;

  return (
    <>
      <PageHeader
        crumbs={crumbs}
        actions={
          <>
            <div className="flex items-center rounded-xl border border-line bg-card">
              <button onClick={() => go(addDays(monday, -7))} className="rounded-l-xl p-2 text-muted hover:bg-card-muted hover:text-ink" aria-label="Forrige uke">
                <ChevronLeft className="size-4" />
              </button>
              <span className="px-2 text-[13px] font-medium text-ink tabular">{weekLabel(monday)}</span>
              <button onClick={() => go(addDays(monday, 7))} disabled={monday >= thisMonday} className="rounded-r-xl p-2 text-muted hover:bg-card-muted hover:text-ink disabled:opacity-40" aria-label="Neste uke">
                <ChevronRight className="size-4" />
              </button>
            </div>
            <Button variant="primary" onClick={() => setExportOpen(true)} disabled={!canExport}>
              <FileDown className="size-4" />
              Kasseeksport til skattemyndighetene
            </Button>
          </>
        }
      />

      <div className={cn("space-y-6 p-4 sm:p-6 lg:p-8", pending && "opacity-60 transition-opacity")}>
        {inProgress && (
          <p className="rounded-2xl bg-warn-bg px-4 py-3 text-sm text-warn-fg">Uka er ikke ferdig. Tallene oppdateres frem til søndag kveld.</p>
        )}

        {/* Nettbetalinger */}
        <Card className="p-0">
          <div className="flex flex-wrap items-start justify-between gap-3 px-6 pt-6">
            <div>
              <CardTitle>Oppgjør for nettbetalinger</CardTitle>
              <p className="mt-1 text-sm text-muted">Betalinger fra nettbestilling og app, utbetalt av betalingsleverandøren.</p>
            </div>
            <Badge tone="off">Betalingsleverandør: Ikke tilkoblet</Badge>
          </div>

          <dl className="mt-5 grid gap-px border-y border-line bg-line sm:grid-cols-4">
            {[
              { label: "Innbetalt", value: formatKr(gross), sub: `${online.totals.orders + refunds.length} ordrer` },
              { label: "Refundert", value: refundTotal ? `−${formatKr(refundTotal)}` : formatKr(0), sub: `${refunds.length} kansellert` },
              { label: "Gebyrer", value: "–", sub: "Kommer fra leverandøren" },
              { label: "Til utbetaling", value: formatKr(payout), sub: "inkl. tips, før gebyrer", strong: true },
            ].map((k) => (
              <div key={k.label} className="bg-card px-6 py-4">
                <dt className="text-[13px] text-muted">{k.label}</dt>
                <dd className={cn("mt-1 text-xl font-semibold tracking-tight tabular", k.strong ? "text-accent" : "text-ink")}>{k.value}</dd>
                <dd className="text-[12px] text-muted">{k.sub}</dd>
              </div>
            ))}
          </dl>

          {online.totals.orders + refunds.length === 0 ? (
            <EmptyState icon={Landmark} title="Ingen nettbetalinger denne uka" text="Oppgjøret fylles ut når gjester betaler på nett." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm whitespace-nowrap">
                <thead className="text-left text-[13px] text-muted">
                  <tr className="border-b border-line">
                    <th className="px-6 py-2.5 font-medium">Dag</th>
                    <th className="px-4 py-2.5 text-right font-medium">Ordrer</th>
                    <th className="px-4 py-2.5 text-right font-medium">Salg</th>
                    <th className="px-4 py-2.5 text-right font-medium">Tips</th>
                    <th className="px-4 py-2.5 text-right font-medium">Refundert</th>
                    <th className="px-6 py-2.5 text-right font-medium">Netto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {online.by_day.map((d) => {
                    const r = refundByDay(d.day);
                    return (
                      <tr key={d.day} className={cn(d.orders === 0 && !r && "text-muted")}>
                        <td className="px-6 py-2.5 capitalize">{shortDay(d.day)}</td>
                        <td className="px-4 py-2.5 text-right tabular">{d.orders}</td>
                        <td className="px-4 py-2.5 text-right tabular">{formatKr(d.sales)}</td>
                        <td className="px-4 py-2.5 text-right tabular">{formatKr(d.tips)}</td>
                        <td className="px-4 py-2.5 text-right tabular">{r ? `−${formatKr(r)}` : "–"}</td>
                        <td className="px-6 py-2.5 text-right font-medium tabular">{formatKr(d.sales + d.tips)}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t border-line bg-card-muted font-semibold text-ink">
                    <td className="px-6 py-3">Sum</td>
                    <td className="px-4 py-3 text-right tabular">{online.totals.orders}</td>
                    <td className="px-4 py-3 text-right tabular">{formatKr(online.totals.sales)}</td>
                    <td className="px-4 py-3 text-right tabular">{formatKr(online.totals.tips)}</td>
                    <td className="px-4 py-3 text-right tabular">{refundTotal ? `−${formatKr(refundTotal)}` : "–"}</td>
                    <td className="px-6 py-3 text-right tabular">{formatKr(payout)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </Card>

        <div className="grid gap-4 lg:grid-cols-2">
          {/* Alle kanaler */}
          <Card>
            <CardTitle>Salg per kanal</CardTitle>
            <p className="mt-1 text-sm text-muted">Hele uka, inkl. mva., uten tips.</p>
            <ul className="mt-4 divide-y divide-line text-sm">
              {all.by_channel.length === 0 && <li className="py-3 text-muted">Ingen salg.</li>}
              {all.by_channel.map((c) => (
                <li key={c.channel} className="flex justify-between py-2.5">
                  <span className="text-ink">{CHANNEL_LABEL[c.channel]} <span className="text-muted">· {c.orders} ordrer</span></span>
                  <span className="font-medium text-ink tabular">{formatKr(c.sales)}</span>
                </li>
              ))}
              {all.by_channel.length > 0 && (
                <li className="flex justify-between py-2.5 font-semibold">
                  <span>Totalt <span className="font-normal text-muted">· herav mva. {formatKr(all.totals.vat)}</span></span>
                  <span className="tabular">{formatKr(all.totals.sales)}</span>
                </li>
              )}
            </ul>
          </Card>

          {/* Kassedager */}
          <Card className="p-0">
            <div className="flex items-start justify-between gap-3 px-6 pt-6">
              <div>
                <CardTitle>Kassedager (Z-rapporter)</CardTitle>
                <p className="mt-1 text-sm text-muted">Dagsoppgjør fra kassen.</p>
              </div>
              <Badge tone="off">Kasse: Ikke tilkoblet</Badge>
            </div>
            {tillDays.length === 0 ? (
              <EmptyState icon={Receipt} title="Ingen kassedager" text="Z-rapporter vises her når kassen er koblet til." />
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-sm whitespace-nowrap">
                  <thead className="border-y border-line text-left text-[13px] text-muted">
                    <tr>
                      <th className="px-6 py-2.5 font-medium">Dag</th>
                      <th className="px-3 py-2.5 font-medium">Z-nr.</th>
                      <th className="px-3 py-2.5 text-right font-medium">Kontant</th>
                      <th className="px-3 py-2.5 text-right font-medium">Kort</th>
                      <th className="px-3 py-2.5 text-right font-medium">Vipps</th>
                      <th className="px-6 py-2.5 text-right font-medium">Totalt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {tillDays.map((d) => (
                      <tr key={d.id}>
                        <td className="px-6 py-2.5 capitalize">{shortDay(d.business_date)}</td>
                        <td className="px-3 py-2.5 tabular">{d.z_number ?? "–"}</td>
                        <td className="px-3 py-2.5 text-right tabular">{formatKr(d.cash_ore)}</td>
                        <td className="px-3 py-2.5 text-right tabular">{formatKr(d.card_ore)}</td>
                        <td className="px-3 py-2.5 text-right tabular">{formatKr(d.vipps_ore)}</td>
                        <td className="px-6 py-2.5 text-right font-medium tabular">{formatKr(d.total_ore)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      </div>

      <Modal open={exportOpen} onClose={() => setExportOpen(false)} title="Kasseeksport (SAF-T Kasse)">
        <div className="space-y-4 text-sm">
          <p className="text-muted">
            Skatteetaten kan be om kassedata i SAF-T Kasse-formatet (XML). Eksporten lages fra kassesystemet og inneholder alle kassetransaksjoner og Z-rapporter for perioden.
          </p>
          <div className="rounded-2xl border border-line p-4">
            <p className="font-medium text-ink">{weekLabel(monday)}</p>
            <p className="mt-0.5 text-muted">{tillDays.length} kassedager · {formatKr(tillDays.reduce((s, d) => s + d.total_ore, 0))}</p>
          </div>
          <Badge tone="off">Ikke tilkoblet – blir tilgjengelig når kassesystemet er koblet på</Badge>
          <div className="flex justify-end gap-2 pt-2">
            <Button onClick={() => setExportOpen(false)}>Lukk</Button>
            <Button variant="primary" disabled>
              <FileDown className="size-4" />
              Last ned SAF-T (XML)
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
