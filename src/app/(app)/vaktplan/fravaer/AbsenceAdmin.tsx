"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Plane, Plus, Trash2, X } from "lucide-react";
import type { StaffContext } from "@/lib/data/staff";
import { osloDateString } from "@/lib/format";
import { shortDay } from "@/lib/period";
import { PageHeader } from "@/components/shell/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { toast } from "@/components/ui/Toast";
import { inputClass } from "@/components/forms/Field";
import { cn } from "@/components/ui/cn";
import { addAbsence, deleteAbsence, setAbsenceStatus } from "../admin-actions";

const KIND: Record<string, string> = { vacation: "Ferie", sick: "Sykdom", child_sick: "Syk barn", leave: "Permisjon", other: "Annet" };
const STATUS = { pending: ["Venter", "warn"], approved: ["Godkjent", "ok"], rejected: ["Avslått", "crit"] } as const;
type Abs = { id: string; employee_id: string; kind: string; starts_on: string; ends_on: string; days: number | null; status: "pending" | "approved" | "rejected"; note: string | null; sick_note?: string | null };

export function AbsenceAdmin({ crumbs, ctx, absences, balances, used }: { crumbs: string[]; ctx: StaffContext; from: string; absences: Abs[]; balances: { employee_id: string; entitled_days: number; carried_over_days: number }[]; used: { employee_id: string; days: number | null }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [adding, setAdding] = useState(false);
  const today = osloDateString();
  const [f, setF] = useState({ employee_id: ctx.employees[0]?.id ?? "", kind: "sick" as Parameters<typeof addAbsence>[0]["kind"], from: today, to: today, note: "", sick_note: null as "egenmelding" | "sykmelding" | null });
  const name = (id: string) => ctx.employees.find((e) => e.id === id)?.name ?? "–";
  const run = (fn: () => Promise<{ ok: boolean; message?: string }>) => start(async () => { const r = await fn(); toast(r.message ?? "", r.ok ? "ok" : "error"); router.refresh(); });
  const nf = new Intl.NumberFormat("nb-NO", { maximumFractionDigits: 1 });

  return (
    <>
      <PageHeader crumbs={crumbs} actions={ctx.canPlan && <Button variant="primary" onClick={() => setAdding(true)}><Plus className="size-4" /> Registrer fravær</Button>} />
      <div className="grid items-start gap-4 p-4 sm:p-6 lg:grid-cols-3 lg:p-8">
        <Card className="p-0 lg:col-span-2">
          <div className="px-6 pt-5 pb-3"><CardTitle>Fravær og ferie</CardTitle></div>
          {absences.length === 0 ? (
            <EmptyState icon={Plane} title="Ingen fravær" text="Ferie, sykdom og permisjon vises her." />
          ) : (
            <ul className="divide-y divide-line border-t border-line">
              {absences.map((a) => {
                const now = a.starts_on <= today && a.ends_on >= today;
                return (
                  <li key={a.id} className="flex flex-wrap items-center gap-3 px-6 py-3 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium text-ink">{name(a.employee_id)} · {KIND[a.kind]}{now && <Badge tone="ok" className="ml-2">Nå</Badge>}</span>
                      <span className="text-muted capitalize">{shortDay(a.starts_on)} – {shortDay(a.ends_on)} · {a.days ?? "–"} dager{a.sick_note && ` · ${a.sick_note}`}{a.note && ` · ${a.note}`}</span>
                    </span>
                    <Badge tone={STATUS[a.status][1]}>{STATUS[a.status][0]}</Badge>
                    {a.status === "pending" && ctx.canPlan && (
                      <>
                        <Button className="h-8 px-2.5" onClick={() => run(() => setAbsenceStatus(a.id, "rejected"))} disabled={pending} aria-label="Avslå"><X className="size-4" /></Button>
                        <Button variant="primary" className="h-8 px-2.5" onClick={() => run(() => setAbsenceStatus(a.id, "approved"))} disabled={pending}><Check className="size-4" /> Godkjenn</Button>
                      </>
                    )}
                    {ctx.canPlan && <button className="rounded-lg p-1.5 text-muted hover:text-crit-fg" onClick={() => run(() => deleteAbsence(a.id))} aria-label="Slett"><Trash2 className="size-4" /></button>}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
        <Card className="p-0">
          <div className="px-6 pt-5 pb-3"><CardTitle>Feriesaldo {today.slice(0, 4)}</CardTitle></div>
          <table className="w-full text-[13px]">
            <thead className="border-y border-line bg-card-muted text-left text-muted"><tr><th className="px-6 py-2 font-medium">Ansatt</th><th className="px-2 py-2 text-right font-medium">Brukt</th><th className="px-6 py-2 text-right font-medium">Igjen</th></tr></thead>
            <tbody className="divide-y divide-line">
              {ctx.employees.filter((e) => e.is_active).map((e) => {
                const b = balances.find((x) => x.employee_id === e.id);
                const u = used.filter((x) => x.employee_id === e.id).reduce((n, x) => n + Number(x.days ?? 0), 0);
                const total = b ? Number(b.entitled_days) + Number(b.carried_over_days) : null;
                return (
                  <tr key={e.id}>
                    <td className="px-6 py-2 text-ink">{e.name}</td>
                    <td className="px-2 py-2 text-right tabular">{nf.format(u)}</td>
                    <td className="px-6 py-2 text-right font-medium tabular">{total === null ? "–" : nf.format(total - u)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      </div>
      <Modal open={adding} onClose={() => setAdding(false)} title="Registrer fravær">
        <div className="space-y-3">
          <select aria-label="Ansatt" className={inputClass} value={f.employee_id} onChange={(e) => setF({ ...f, employee_id: e.target.value })}>
            {ctx.employees.filter((e) => e.is_active).map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
          <select aria-label="Type" className={inputClass} value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as typeof f.kind })}>
            {Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          {f.kind === "sick" && (
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Egenmelding eller sykmelding">
              {(["egenmelding", "sykmelding"] as const).map((k) => (
                <button key={k} type="button" role="radio" aria-checked={f.sick_note === k} onClick={() => setF({ ...f, sick_note: k })}
                  className={cn("h-10 rounded-xl border text-sm", f.sick_note === k ? "border-accent bg-ok-bg font-medium text-ok-fg" : "border-line text-muted")}>
                  {k === "egenmelding" ? "Egenmelding" : "Sykmelding"}
                </button>
              ))}
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            <input type="date" aria-label="Fra" className={inputClass} value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} />
            <input type="date" aria-label="Til" className={inputClass} value={f.to} min={f.from} onChange={(e) => setF({ ...f, to: e.target.value })} />
          </div>
          <input aria-label="Kommentar" className={inputClass} placeholder="Kommentar (valgfritt)" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
          <div className="flex justify-end gap-2 pt-2">
            <Button onClick={() => setAdding(false)}>Avbryt</Button>
            <Button variant="primary" disabled={pending} onClick={() => run(async () => { const r = await addAbsence(f); if (r.ok) setAdding(false); return r; })}>Lagre</Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
