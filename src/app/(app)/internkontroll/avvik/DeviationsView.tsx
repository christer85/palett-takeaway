"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AlertTriangle, Plus, Search, ShieldAlert } from "lucide-react";
import { CATEGORY, SEVERITY, STATUS, deviationNo, ikDate, isOverdue, type IkCategory, type IkSeverity, type IkStatus } from "@/lib/ik";
import { osloDateString } from "@/lib/format";
import type { DeviationRow, IkContext } from "@/lib/data/ik";
import { PageHeader } from "@/components/shell/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { NewDeviationSheet } from "./NewDeviationSheet";
import { DeviationSheet } from "./DeviationSheet";

type Ctx = Pick<IkContext, "isManager" | "employees" | "myEmployeeId" | "userId" | "isKitchen" | "staff">;
type Tab = "open" | "mine" | "closed" | "all";

export function DeviationsView({ crumbs, ctx, deviations, openId, startNew }: { crumbs: string[]; ctx: Ctx; deviations: DeviationRow[]; openId: string | null; startNew: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const [tab, setTab] = useState<Tab>("open");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<IkCategory | "">("");
  const [sev, setSev] = useState<IkSeverity | "">("");
  const [creating, setCreating] = useState(startNew);
  const [selected, setSelected] = useState<string | null>(openId);
  const today = osloDateString();

  // Åpent avvik speiles i URL-en (?id=) så lenker fra oversikten virker
  const open = (id: string | null) => {
    setSelected(id);
    router.replace(id ? `${pathname}?id=${id}` : pathname, { scroll: false });
  };

  const counts = useMemo(() => ({
    open: deviations.filter((d) => d.status !== "lukket").length,
    mine: deviations.filter((d) => d.created_by === ctx.userId || (ctx.myEmployeeId && d.responsible_id === ctx.myEmployeeId)).length,
    closed: deviations.filter((d) => d.status === "lukket").length,
    all: deviations.length,
  }), [deviations, ctx.userId, ctx.myEmployeeId]);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return deviations
      .filter((d) => {
        if (tab === "open" && d.status === "lukket") return false;
        if (tab === "closed" && d.status !== "lukket") return false;
        if (tab === "mine" && !(d.created_by === ctx.userId || (ctx.myEmployeeId && d.responsible_id === ctx.myEmployeeId))) return false;
        if (cat && d.category !== cat) return false;
        if (sev && d.severity !== sev) return false;
        return !s || `${d.title} ${deviationNo(d.year, d.number)}`.toLowerCase().includes(s);
      })
      .sort((a, b) => {
        // Åpne: forfalte og alvorligste først
        if (tab === "open") {
          const ao = isOverdue(a.due_date, a.status, today) ? 1 : 0;
          const bo = isOverdue(b.due_date, b.status, today) ? 1 : 0;
          if (ao !== bo) return bo - ao;
          const s2 = SEVERITY[b.severity].rank - SEVERITY[a.severity].rank;
          if (s2) return s2;
        }
        return b.occurred_at.localeCompare(a.occurred_at);
      });
  }, [deviations, tab, q, cat, sev, today, ctx.userId, ctx.myEmployeeId]);

  const tabs: { key: Tab; label: string }[] = [
    { key: "open", label: "Åpne" },
    { key: "mine", label: ctx.isManager ? "Mine" : "Meldt av meg / mitt ansvar" },
    { key: "closed", label: "Lukket" },
    { key: "all", label: "Alle" },
  ];
  const selectClass = cn(inputClass.replace("w-full", "w-auto"), "h-9 pr-8 text-[13px]");
  const empName = (id: string | null) => ctx.employees.find((e) => e.id === id)?.name;

  return (
    <>
      <PageHeader crumbs={crumbs} actions={<Button variant="primary" onClick={() => setCreating(true)} className="hidden sm:inline-flex"><Plus className="size-4" /> Nytt avvik</Button>} />
      <div className="space-y-4 p-4 pb-28 sm:p-6 lg:p-8">
        {!ctx.isManager && (
          <p className="rounded-2xl bg-card-muted p-4 text-sm text-muted">
            Du ser avvik du har meldt selv og avvik du er ansvarlig for. Lederne ser alle avvik og følger dem opp.
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1 rounded-xl bg-card-muted p-1" role="tablist" aria-label="Utvalg">
            {tabs.map((t) => (
              <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}
                className={cn("rounded-lg px-2.5 py-1 text-[13px] font-medium", tab === t.key ? "bg-card text-ink shadow-sm" : "text-muted hover:text-ink")}>
                {t.label} <span className="text-muted">{counts[t.key]}</span>
              </button>
            ))}
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
            <input type="search" className={cn(inputClass, "h-9 w-48 pl-9 text-[13px]")} placeholder="Søk" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Søk" />
          </div>
          <select aria-label="Kategori" className={selectClass} value={cat} onChange={(e) => setCat(e.target.value as IkCategory | "")}>
            <option value="">Alle kategorier</option>
            {(Object.keys(CATEGORY) as IkCategory[]).map((c) => <option key={c} value={c}>{CATEGORY[c]}</option>)}
          </select>
          <select aria-label="Alvorlighet" className={selectClass} value={sev} onChange={(e) => setSev(e.target.value as IkSeverity | "")}>
            <option value="">All alvorlighet</option>
            {(Object.keys(SEVERITY) as IkSeverity[]).map((s) => <option key={s} value={s}>{SEVERITY[s].label}</option>)}
          </select>
        </div>

        {list.length === 0 ? (
          <Card className="p-0">
            <EmptyState icon={ShieldAlert}
              title={deviations.length ? "Ingen avvik her" : "Ingen avvik ennå"}
              text={deviations.length ? "Prøv et annet utvalg eller søk." : "Når noe går galt eller nesten går galt, registrerer du det her."}
              action={<Button variant="primary" onClick={() => setCreating(true)}><Plus className="size-4" /> Nytt avvik</Button>} />
          </Card>
        ) : (
          <Card className="overflow-hidden p-0">
            <ul className="divide-y divide-line">
              {list.map((d) => {
                const late = isOverdue(d.due_date, d.status, today);
                return (
                  <li key={d.id}>
                    <button onClick={() => open(d.id)} className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-card-muted/60">
                      <span className={cn("mt-1.5 size-2.5 shrink-0 rounded-full",
                        d.status === "lukket" ? "bg-ok-fg" : d.severity === "kritisk" || d.severity === "hoy" ? "bg-crit-fg" : d.severity === "middels" ? "bg-warn-fg" : "bg-off-fg")} aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="truncate text-sm font-medium text-ink">{d.title}</span>
                          {late && <Badge tone="crit"><AlertTriangle className="size-3" /> Forfalt</Badge>}
                        </span>
                        <span className="mt-0.5 block text-[12px] text-muted">
                          {deviationNo(d.year, d.number)} · {CATEGORY[d.category]} · {ikDate(d.occurred_at)}
                          {empName(d.responsible_id) && ` · ${empName(d.responsible_id)}`}
                          {d.due_date && d.status !== "lukket" && ` · frist ${ikDate(d.due_date)}`}
                        </span>
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-1">
                        <Badge tone={STATUS[d.status as IkStatus].tone}>{STATUS[d.status as IkStatus].label}</Badge>
                        <span className="text-[12px] text-muted">{SEVERITY[d.severity].label}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>
        )}
      </div>

      {/* Stor knapp på mobil – lett å treffe med våte hender */}
      <button onClick={() => setCreating(true)}
        className="fixed right-4 bottom-4 z-30 flex h-14 items-center gap-2 rounded-full bg-accent px-6 text-[15px] font-semibold text-accent-text shadow-lg sm:hidden">
        <Plus className="size-5" /> Nytt avvik
      </button>

      {creating && <NewDeviationSheet ctx={ctx} onClose={() => setCreating(false)} onCreated={(id) => { setCreating(false); open(id); }} />}
      {selected && <DeviationSheet key={selected} id={selected} ctx={ctx} onClose={() => open(null)} />}
    </>
  );
}
