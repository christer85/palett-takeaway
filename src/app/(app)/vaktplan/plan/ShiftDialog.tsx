"use client";

import { useState, useTransition } from "react";
import { AlertTriangle, Loader2, Trash2 } from "lucide-react";
import type { StaffContext, WeekData } from "@/lib/data/staff";
import { checkAml, overlaps, type PlanShift } from "@/lib/staff";
import { formatHours, minutes, shiftRange } from "@/lib/time";
import { mondayOf } from "@/lib/period";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { TimeSelect } from "@/components/forms/TimeSelect";
import { deleteShift, saveShift } from "../actions";

export type ShiftDraft = {
  id?: string;
  employee_id: string | null;
  staff_role_id: string | null;
  department_id: string;
  date: string;
  start: string;
  end: string;
  break_minutes: number;
  note: string;
  is_published?: boolean;
};

export function ShiftDialog({
  draft,
  ctx,
  shifts,
  availability,
  absences,
  onClose,
  onSaved,
}: {
  draft: ShiftDraft;
  ctx: StaffContext;
  shifts: PlanShift[];
  availability: WeekData["availability"];
  absences: WeekData["absences"];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [v, setV] = useState(draft);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const set = <K extends keyof ShiftDraft>(k: K, val: ShiftDraft[K]) => setV((x) => ({ ...x, [k]: val }));
  const deps = ctx.departments.filter((d) => ctx.managedDepartments.includes(d.id));
  const range = shiftRange(v.date, v.start, v.end);
  const length = minutes(range.starts_at, range.ends_at);

  // Advarsler mens man redigerer: tilgjengelighet, fravær og AML
  const warnings: string[] = [];
  const candidates = ctx.employees
    .filter((e) => e.is_active && (!v.department_id || e.departments.includes(v.department_id)))
    .map((e) => {
      const un = availability.some((a) => a.employee_id === e.id && overlaps(a.starts_at, a.ends_at, range.starts_at, range.ends_at));
      const abs = absences.some((a) => a.employee_id === e.id && a.status !== "rejected" && a.starts_on <= v.date && a.ends_on >= v.date);
      const qualified = !v.staff_role_id || e.roles.includes(v.staff_role_id);
      return { e, un, abs, qualified };
    });
  if (v.employee_id) {
    const c = candidates.find((x) => x.e.id === v.employee_id);
    if (c?.un) warnings.push("Den ansatte har meldt seg utilgjengelig i dette tidsrommet.");
    if (c?.abs) warnings.push("Den ansatte har fravær denne dagen.");
    if (c && !c.qualified) warnings.push("Den ansatte har ikke denne funksjonen.");
    const me: PlanShift = { id: v.id ?? "ny", employee_id: v.employee_id, staff_role_id: v.staff_role_id, department_id: v.department_id, ...range, break_minutes: v.break_minutes, note: null, is_published: false };
    const aml = checkAml([...shifts.filter((s) => s.id !== v.id), me], mondayOf(v.date), ctx.settings);
    warnings.push(...(aml.byShift.get(me.id) ?? []), ...(aml.byEmployee.get(v.employee_id) ?? []));
  }

  const save = () =>
    start(async () => {
      setError(null);
      const res = await saveShift({ ...v, note: v.note || null });
      if (!res.ok) return setError(res.message ?? "Kunne ikke lagre.");
      toast(res.message ?? "Lagret.");
      onSaved();
    });

  return (
    <Modal open onClose={onClose} title={v.id ? "Endre vakt" : "Ny vakt"}>
      <div className="space-y-4">
        {v.id && <Badge tone={v.is_published ? "ok" : "warn"}>{v.is_published ? "Publisert" : "Utkast"}</Badge>}
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm">
            <span className="mb-1 block font-medium text-ink">Avdeling</span>
            <select className={inputClass} value={v.department_id} onChange={(e) => set("department_id", e.target.value)}>
              {deps.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium text-ink">Funksjon</span>
            <select className={inputClass} value={v.staff_role_id ?? ""} onChange={(e) => set("staff_role_id", e.target.value || null)}>
              <option value="">Ingen</option>
              {ctx.roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </label>
        </div>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink">Medarbeider</span>
          <select className={inputClass} value={v.employee_id ?? ""} onChange={(e) => set("employee_id", e.target.value || null)}>
            <option value="">Ledig vakt</option>
            {candidates.map(({ e, un, abs, qualified }) => (
              <option key={e.id} value={e.id}>
                {e.name}
                {un ? " – utilgjengelig" : abs ? " – fravær" : !qualified ? " – mangler funksjon" : ""}
              </option>
            ))}
          </select>
        </label>
        <div className="grid grid-cols-[1fr_auto_auto_auto] items-end gap-2">
          <label className="text-sm">
            <span className="mb-1 block font-medium text-ink">Dato</span>
            <input type="date" className={inputClass} value={v.date} onChange={(e) => e.target.value && set("date", e.target.value)} />
          </label>
          <TimeSelect value={v.start} onChange={(x) => set("start", x)} label="Start" />
          <TimeSelect value={v.end} onChange={(x) => set("end", x)} label="Slutt" />
          <label className="text-sm">
            <span className="mb-1 block font-medium text-ink">Pause</span>
            <select className={cn(inputClass, "w-24")} value={v.break_minutes} onChange={(e) => set("break_minutes", Number(e.target.value))} aria-label="Pause i minutter">
              {[0, 15, 30, 45, 60].map((m) => <option key={m} value={m}>{m} min</option>)}
            </select>
          </label>
        </div>
        <p className="text-[13px] text-muted">
          {formatHours(length)} totalt · {formatHours(Math.max(0, length - v.break_minutes))} betalt
          {length > ctx.settings.break_threshold_minutes && v.break_minutes < ctx.settings.auto_break_minutes && ` · obs: vakter over ${formatHours(ctx.settings.break_threshold_minutes)} får ${ctx.settings.auto_break_minutes} min ubetalt pause i timelista`}
        </p>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink">Kommentar</span>
          <input className={inputClass} value={v.note} onChange={(e) => set("note", e.target.value)} placeholder="F.eks. «Åpner», «Varetelling»" />
        </label>

        {warnings.length > 0 && (
          <ul className="space-y-1 rounded-xl bg-crit-bg px-3 py-2 text-[13px] text-crit-fg" role="alert">
            {warnings.map((w, i) => (
              <li key={i} className="flex gap-1.5"><AlertTriangle className="mt-0.5 size-3.5 shrink-0" />{w}</li>
            ))}
          </ul>
        )}
        {error && <p className="text-sm text-crit-fg">{error}</p>}

        <div className="flex gap-2 pt-1">
          {v.id && (
            <Button variant="ghost" className="text-crit-fg" disabled={pending} onClick={() => start(async () => { const r = await deleteShift(v.id!); toast(r.message ?? "", r.ok ? "ok" : "error"); if (r.ok) onSaved(); })}>
              <Trash2 className="size-4" /> Slett
            </Button>
          )}
          <div className="ml-auto flex gap-2">
            <Button onClick={onClose}>Avbryt</Button>
            <Button variant="primary" onClick={save} disabled={pending || !v.department_id}>
              {pending && <Loader2 className="size-4 animate-spin" />}
              {warnings.length ? "Lagre likevel" : "Lagre"}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
