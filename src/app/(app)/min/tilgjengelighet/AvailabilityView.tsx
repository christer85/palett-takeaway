"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarOff, Trash2 } from "lucide-react";
import { addDays, formatDayLong, osloDateString } from "@/lib/format";
import { osloDate, osloTime } from "@/lib/time";
import { PageHeader } from "@/components/shell/PageHeader";
import { Card, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { toast } from "@/components/ui/Toast";
import { inputClass } from "@/components/forms/Field";
import { TimeSelect } from "@/components/forms/TimeSelect";
import { addAvailability, removeAvailability } from "../actions";

type Item = { id: string; starts_at: string; ends_at: string; reason: string | null };

export function AvailabilityView({ items, hasEmployee }: { items: Item[]; hasEmployee: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [f, setF] = useState({ date: addDays(osloDateString(), 1), allDay: true, from: "16:00", to: "23:00", reason: "" });

  const run = (fn: () => Promise<{ ok: boolean; message?: string }>) =>
    start(async () => {
      const r = await fn();
      toast(r.message ?? "", r.ok ? "ok" : "error");
      router.refresh();
    });

  return (
    <>
      <PageHeader crumbs={["Min side", "Tilgjengelighet"]} />
      <div className="mx-auto w-full max-w-2xl space-y-4 p-4 sm:p-6">
        <Card>
          <CardTitle>Meld deg utilgjengelig</CardTitle>
          <p className="mt-1 text-sm text-muted">Lederen din ser det i vaktplanen og får advarsel hvis du blir satt opp.</p>
          <div className="mt-4 space-y-3">
            <input type="date" className={inputClass} value={f.date} min={osloDateString()} onChange={(e) => setF({ ...f, date: e.target.value })} aria-label="Dato" />
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <label className="flex items-center gap-1.5"><input type="radio" checked={f.allDay} onChange={() => setF({ ...f, allDay: true })} className="accent-[var(--accent)]" /> Hele dagen</label>
              <label className="flex items-center gap-1.5"><input type="radio" checked={!f.allDay} onChange={() => setF({ ...f, allDay: false })} className="accent-[var(--accent)]" /> Fra–til</label>
              {!f.allDay && (
                <span className="flex items-center gap-2">
                  <TimeSelect value={f.from} onChange={(x) => setF({ ...f, from: x })} label="Fra" />–<TimeSelect value={f.to} onChange={(x) => setF({ ...f, to: x })} label="Til" />
                </span>
              )}
            </div>
            <input className={inputClass} placeholder="Grunn (valgfritt), f.eks. eksamen" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} aria-label="Grunn" />
            <Button variant="primary" className="w-full sm:w-auto" disabled={pending || !hasEmployee} onClick={() => run(() => addAvailability(f))}>Lagre</Button>
          </div>
        </Card>

        <Card className="p-0">
          <div className="px-5 pt-5"><CardTitle>Når du ikke kan jobbe</CardTitle></div>
          {items.length === 0 ? (
            <EmptyState icon={CalendarOff} title="Ingen registrert" text="Datoer du melder deg utilgjengelig vises her." />
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {items.map((a) => {
                const allDay = osloTime(a.starts_at) === "00:00" && osloTime(a.ends_at) === "00:00";
                return (
                  <li key={a.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                    <span className="flex-1">
                      <span className="block font-medium text-ink capitalize">{formatDayLong(new Date(a.starts_at))}</span>
                      <span className="text-muted">{allDay ? "Hele dagen" : `${osloTime(a.starts_at)}–${osloTime(a.ends_at)}`}{osloDate(a.ends_at) > addDays(osloDate(a.starts_at), 1) && " (flere dager)"}{a.reason && ` · ${a.reason}`}</span>
                    </span>
                    <button className="rounded-lg p-2 text-muted hover:text-crit-fg" aria-label="Fjern" onClick={() => run(() => removeAvailability(a.id))}><Trash2 className="size-4" /></button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
