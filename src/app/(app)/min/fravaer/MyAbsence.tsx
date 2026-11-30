"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plane } from "lucide-react";
import { addDays, osloDateString } from "@/lib/format";
import { shortDay } from "@/lib/period";
import { PageHeader } from "@/components/shell/PageHeader";
import { Card, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { toast } from "@/components/ui/Toast";
import { inputClass } from "@/components/forms/Field";
import { requestAbsence } from "../actions";

export const ABSENCE_LABEL: Record<string, string> = { vacation: "Ferie", sick: "Sykdom", child_sick: "Syk barn", leave: "Permisjon", other: "Annet fravær" };
const STATUS = { pending: { label: "Venter", tone: "warn" }, approved: { label: "Godkjent", tone: "ok" }, rejected: { label: "Avslått", tone: "crit" } } as const;

type Abs = { id: string; kind: string; starts_on: string; ends_on: string; days: number | null; status: "pending" | "approved" | "rejected"; note: string | null };

export function MyAbsence({ absences, balance, hasEmployee }: { absences: Abs[]; balance: { total: number; used: number; pending: number; left: number } | null; hasEmployee: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const from0 = addDays(osloDateString(), 14);
  const [f, setF] = useState({ kind: "vacation" as "vacation" | "leave" | "other", from: from0, to: addDays(from0, 4), note: "" });
  const nf = new Intl.NumberFormat("nb-NO", { maximumFractionDigits: 1 });

  return (
    <>
      <PageHeader crumbs={["Min side", "Ferie og fravær"]} />
      <div className="mx-auto w-full max-w-2xl space-y-4 p-4 sm:p-6">
        {balance && (
          <div className="grid grid-cols-3 gap-3">
            {[
              ["Feriedager i år", nf.format(balance.total)],
              ["Brukt", nf.format(balance.used)],
              ["Igjen", nf.format(balance.left)],
            ].map(([l, v]) => (
              <Card key={l} className="p-4">
                <p className="text-[12px] text-muted">{l}</p>
                <p className="mt-1 text-xl font-semibold text-ink tabular">{v}</p>
              </Card>
            ))}
          </div>
        )}
        {balance && balance.pending > 0 && <p className="text-[13px] text-muted">{nf.format(balance.pending)} dager venter på godkjenning.</p>}

        <Card>
          <CardTitle>Søk om fri</CardTitle>
          <div className="mt-4 space-y-3">
            <select className={inputClass} value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as typeof f.kind })} aria-label="Type">
              <option value="vacation">Ferie</option>
              <option value="leave">Permisjon</option>
              <option value="other">Annet</option>
            </select>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-sm"><span className="mb-1 block text-muted">Fra</span><input type="date" className={inputClass} value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></label>
              <label className="text-sm"><span className="mb-1 block text-muted">Til</span><input type="date" className={inputClass} value={f.to} min={f.from} onChange={(e) => setF({ ...f, to: e.target.value })} /></label>
            </div>
            <input className={inputClass} placeholder="Kommentar (valgfritt)" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} aria-label="Kommentar" />
            <Button variant="primary" className="w-full sm:w-auto" disabled={pending || !hasEmployee} onClick={() => start(async () => { const r = await requestAbsence(f); toast(r.message ?? "", r.ok ? "ok" : "error"); router.refresh(); })}>
              Send søknad
            </Button>
            <p className="text-[12px] text-muted">Sykdom meldes direkte til lederen din.</p>
          </div>
        </Card>

        <Card className="p-0">
          <div className="px-5 pt-5"><CardTitle>Mitt fravær i år</CardTitle></div>
          {absences.length === 0 ? (
            <EmptyState icon={Plane} title="Ingen fravær" text="Ferie og fravær du søker om vises her." />
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {absences.map((a) => (
                <li key={a.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                  <span className="flex-1">
                    <span className="block font-medium text-ink">{ABSENCE_LABEL[a.kind]} · {a.days ?? "–"} {a.days === 1 ? "dag" : "dager"}</span>
                    <span className="text-muted capitalize">{shortDay(a.starts_on)} – {shortDay(a.ends_on)}</span>
                  </span>
                  <Badge tone={STATUS[a.status].tone}>{STATUS[a.status].label}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
