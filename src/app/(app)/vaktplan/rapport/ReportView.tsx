"use client";

import { useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { BarChart3, ChevronLeft, ChevronRight, Download } from "lucide-react";
import { formatKr } from "@/lib/format";
import { formatHours } from "@/lib/time";
import { PageHeader } from "@/components/shell/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";

export type ReportRow = {
  id: string;
  name: string;
  /** minutter */
  planned: number;
  worked: number;
  workDays: number;
  /** øre, timelønn × betalte timer (uten tillegg og arbeidsgiveravgift) */
  cost: number;
  /** timelisterader som må avklares */
  open: number;
  /** dager */
  sick: number;
  childSick: number;
  vacation: number;
  other: number;
};

type Period = { kind: "maned" | "aar"; value: string };

const MONTHS = ["januar", "februar", "mars", "april", "mai", "juni", "juli", "august", "september", "oktober", "november", "desember"];
const num = (n: number, d = 1) => new Intl.NumberFormat("nb-NO", { maximumFractionDigits: d }).format(n);
/** Sykefravær: sykedager / (sykedager + dager med arbeid). Sykt barn telles ikke med. */
const sickPct = (sick: number, workDays: number) => (sick + workDays > 0 ? (sick / (sick + workDays)) * 100 : null);

export function ReportView({ crumbs, rows, period, departmentId, departments, upToToday }: { crumbs: string[]; rows: ReportRow[]; period: Period; departmentId: string | null; departments: { id: string; name: string }[]; upToToday: string | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, start] = useTransition();

  const go = (p: Period, dep: string | null = departmentId) => {
    const sp = new URLSearchParams();
    sp.set(p.kind, p.value);
    if (dep) sp.set("avdeling", dep);
    start(() => router.replace(`${pathname}?${sp}`));
  };
  const step = (n: number) => {
    if (period.kind === "aar") return go({ kind: "aar", value: String(Number(period.value) + n) });
    const [y, m] = period.value.split("-").map(Number);
    const d = new Date(Date.UTC(y, m - 1 + n, 1));
    go({ kind: "maned", value: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}` });
  };
  const label = period.kind === "aar" ? period.value : `${MONTHS[Number(period.value.slice(5)) - 1]} ${period.value.slice(0, 4)}`;

  const sum = rows.reduce(
    (t, r) => ({ planned: t.planned + r.planned, worked: t.worked + r.worked, workDays: t.workDays + r.workDays, cost: t.cost + r.cost, open: t.open + r.open, sick: t.sick + r.sick, childSick: t.childSick + r.childSick, vacation: t.vacation + r.vacation, other: t.other + r.other }),
    { planned: 0, worked: 0, workDays: 0, cost: 0, open: 0, sick: 0, childSick: 0, vacation: 0, other: 0 },
  );
  const totalPct = sickPct(sum.sick, sum.workDays);

  function download() {
    const head = ["Medarbeider", "Planlagt timer", "Arbeidet timer", "Differanse timer", "Lønnskostnad kr", "Syk dager", "Sykefravær %", "Sykt barn dager", "Ferie dager", "Annet fravær dager", "Må avklares"];
    const dec = (n: number, d = 2) => n.toFixed(d).replace(".", ",");
    const line = (name: string, r: Omit<ReportRow, "id" | "name">) => {
      const pct = sickPct(r.sick, r.workDays);
      return [name, dec(r.planned / 60), dec(r.worked / 60), dec((r.worked - r.planned) / 60), dec(r.cost / 100), dec(r.sick, 1), pct === null ? "" : dec(pct, 1), dec(r.childSick, 1), dec(r.vacation, 1), dec(r.other, 1), String(r.open)];
    };
    const csv = [head, ...rows.map((r) => line(r.name, r)), line("Sum", sum)].map((l) => l.map((c) => `"${c.replace(/"/g, '""')}"`).join(";")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `rapport-${period.value}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const th = "px-3 py-2.5 text-right text-[12px] font-medium text-muted whitespace-nowrap";
  const td = "px-3 py-2.5 text-right tabular whitespace-nowrap";
  const diff = (r: { planned: number; worked: number }) => {
    const d = r.worked - r.planned;
    return <span className={cn(d > 0 ? "text-warn-fg" : d < 0 ? "text-muted" : "")}>{d > 0 ? "+" : d < 0 ? "−" : ""}{formatHours(Math.abs(d))}</span>;
  };
  const pctCell = (p: number | null) => (p === null ? "–" : <span className={cn(p >= 8 ? "font-semibold text-crit-fg" : p >= 5 ? "text-warn-fg" : "")}>{num(p)} %</span>);

  return (
    <>
      <PageHeader
        crumbs={crumbs}
        actions={
          <>
            {departments.length > 1 && (
              <select aria-label="Avdeling" value={departmentId ?? ""} onChange={(e) => go(period, e.target.value || null)} className={cn(inputClass.replace("w-full", "w-auto"), "h-9 pr-8 text-[13px]")}>
                <option value="">Alle avdelinger</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            )}
            <div role="radiogroup" aria-label="Periode" className="flex rounded-xl border border-line bg-card p-0.5">
              {(["maned", "aar"] as const).map((k) => (
                <button key={k} role="radio" aria-checked={period.kind === k} onClick={() => go(k === "aar" ? { kind: "aar", value: (period.kind === "aar" ? period.value : period.value.slice(0, 4)) } : { kind: "maned", value: period.kind === "maned" ? period.value : `${period.value}-01` })} className={cn("h-8 rounded-[10px] px-3 text-[13px]", period.kind === k ? "bg-accent text-accent-text" : "text-muted hover:text-ink")}>
                  {k === "maned" ? "Måned" : "År"}
                </button>
              ))}
            </div>
            <div className="flex items-center rounded-xl border border-line bg-card">
              <button onClick={() => step(-1)} className="rounded-l-xl p-2 text-muted hover:bg-card-muted" aria-label="Forrige periode"><ChevronLeft className="size-4" /></button>
              <span className="px-2 text-[13px] font-medium text-ink first-letter:uppercase">{label}</span>
              <button onClick={() => step(1)} className="rounded-r-xl p-2 text-muted hover:bg-card-muted" aria-label="Neste periode"><ChevronRight className="size-4" /></button>
            </div>
            <Button onClick={download} disabled={!rows.length}><Download className="size-4" /> CSV</Button>
          </>
        }
      />
      <div className={cn("space-y-4 p-4 sm:p-6 lg:p-8", pending && "opacity-60")}>
        <div className="grid gap-3 sm:grid-cols-3">
          <Card>
            <p className="text-[13px] text-muted">Arbeidet</p>
            <p className="mt-1 text-2xl font-semibold text-ink tabular">{formatHours(sum.worked)}</p>
            <p className="text-[12px] text-muted">planlagt {formatHours(sum.planned)}</p>
          </Card>
          <Card>
            <p className="text-[13px] text-muted">Lønnskostnad</p>
            <p className="mt-1 text-2xl font-semibold text-ink tabular">{formatKr(Math.round(sum.cost / 100) * 100)}</p>
            <p className="text-[12px] text-muted">timelønn, uten tillegg og arbeidsgiveravgift</p>
          </Card>
          <Card>
            <p className="text-[13px] text-muted">Sykefravær</p>
            <p className="mt-1 text-2xl font-semibold text-ink tabular">{totalPct === null ? "–" : `${num(totalPct)} %`}</p>
            <p className="text-[12px] text-muted">{num(sum.sick)} sykedager · sykt barn ikke medregnet</p>
          </Card>
        </div>

        {rows.length === 0 ? (
          <Card className="p-0"><EmptyState icon={BarChart3} title="Ingen data i perioden" text="Timer og fravær vises her når det finnes vakter eller timelister." /></Card>
        ) : (
          <Card className="overflow-x-auto p-0">
            <table className="w-full min-w-[920px] text-sm">
              <thead className="border-b border-line bg-card-muted">
                <tr>
                  <th className="px-4 py-2.5 text-left text-[12px] font-medium text-muted">Medarbeider</th>
                  <th className={th}>Planlagt</th>
                  <th className={th}>Arbeidet</th>
                  <th className={th}>Differanse</th>
                  <th className={th}>Lønnskostnad</th>
                  <th className={th}>Syk</th>
                  <th className={th}>Sykefravær</th>
                  <th className={th}>Sykt barn</th>
                  <th className={th}>Ferie</th>
                  <th className={th}>Annet fravær</th>
                  <th className={th}>Må avklares</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-2.5 font-medium text-ink">{r.name}</td>
                    <td className={td}>{formatHours(r.planned)}</td>
                    <td className={td}>{formatHours(r.worked)}</td>
                    <td className={td}>{diff(r)}</td>
                    <td className={td}>{formatKr(Math.round(r.cost / 100) * 100)}</td>
                    <td className={td}>{r.sick ? `${num(r.sick)} d` : "–"}</td>
                    <td className={td}>{pctCell(sickPct(r.sick, r.workDays))}</td>
                    <td className={td}>{r.childSick ? `${num(r.childSick)} d` : "–"}</td>
                    <td className={td}>{r.vacation ? `${num(r.vacation)} d` : "–"}</td>
                    <td className={td}>{r.other ? `${num(r.other)} d` : "–"}</td>
                    <td className={td}>{r.open ? <span className="text-warn-fg">{r.open}</span> : "–"}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t-2 border-line bg-card-muted font-semibold text-ink">
                <tr>
                  <td className="px-4 py-2.5">Sum</td>
                  <td className={td}>{formatHours(sum.planned)}</td>
                  <td className={td}>{formatHours(sum.worked)}</td>
                  <td className={td}>{diff(sum)}</td>
                  <td className={td}>{formatKr(Math.round(sum.cost / 100) * 100)}</td>
                  <td className={td}>{num(sum.sick)} d</td>
                  <td className={td}>{pctCell(totalPct)}</td>
                  <td className={td}>{num(sum.childSick)} d</td>
                  <td className={td}>{num(sum.vacation)} d</td>
                  <td className={td}>{num(sum.other)} d</td>
                  <td className={td}>{sum.open || "–"}</td>
                </tr>
              </tfoot>
            </table>
          </Card>
        )}
        <p className="text-[12px] text-muted">
          Arbeidet = betalte timer fra timelistene{upToToday ? " (perioden er ikke ferdig)" : ""}. Sykefravær = sykedager delt på sykedager pluss dager med arbeid. Sykt barn regnes ikke med, slik SSB gjør. Fravær som går over flere perioder fordeles på dagene i perioden.
        </p>
      </div>
    </>
  );
}
