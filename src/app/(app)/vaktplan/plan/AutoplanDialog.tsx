"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Sparkles } from "lucide-react";
import type { StaffContext, WeekData } from "@/lib/data/staff";
import { suggestAssignments, type PlanShift } from "@/lib/staff";
import { shortDay } from "@/lib/period";
import { osloDate, osloTime } from "@/lib/time";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { toast } from "@/components/ui/Toast";
import { assignShifts } from "../actions";

/** Regelbasert autoplanlegging av ledige vakter. (AI-forslag kobles på i fase 9.) */
export function AutoplanDialog({ ctx, shifts, open, week, monday, onClose }: { ctx: StaffContext; shifts: PlanShift[]; open: PlanShift[]; week: WeekData; monday: string; onClose: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const suggestions = useMemo(
    () =>
      suggestAssignments({
        open,
        shifts,
        employees: ctx.employees,
        unavailable: week.availability,
        absences: week.absences,
        monday,
        rules: ctx.settings,
      }),
    [open, shifts, ctx, week, monday],
  );
  const [chosen, setChosen] = useState(() => new Set(suggestions.map((s) => s.shiftId)));
  const roleName = (id: string | null) => ctx.roles.find((r) => r.id === id)?.name ?? "";

  return (
    <Modal open onClose={onClose} title="Autoplanlegg ledige vakter">
      <p className="mb-3 flex items-start gap-2 text-sm text-muted">
        <Sparkles className="mt-0.5 size-4 shrink-0 text-accent" />
        Forslagene tar hensyn til avdeling, funksjon, tilgjengelighet, fravær og hviletid (AML), og fordeler timene jevnt.
      </p>
      {suggestions.length === 0 ? (
        <p className="rounded-xl bg-card-muted p-4 text-sm text-ink">Fant ingen ledige medarbeidere som passer uten å bryte reglene. Vurder å spørre noen direkte.</p>
      ) : (
        <ul className="max-h-[50vh] divide-y divide-line overflow-y-auto rounded-xl border border-line">
          {suggestions.map((s) => {
            const shift = open.find((o) => o.id === s.shiftId)!;
            return (
              <li key={s.shiftId}>
                <label className="flex items-center gap-3 px-3 py-2.5 text-sm">
                  <input
                    type="checkbox"
                    checked={chosen.has(s.shiftId)}
                    onChange={(e) => setChosen((c) => { const n = new Set(c); if (e.target.checked) n.add(s.shiftId); else n.delete(s.shiftId); return n; })}
                    className="accent-[var(--accent)]"
                  />
                  <span className="flex-1">
                    <span className="block text-ink capitalize">{shortDay(osloDate(shift.starts_at))} {osloTime(shift.starts_at)}–{osloTime(shift.ends_at)} · {roleName(shift.staff_role_id)}</span>
                    <span className="block text-[12px] text-muted">{s.reason}</span>
                  </span>
                  <span className="font-medium text-ink">{s.employeeName}</span>
                </label>
              </li>
            );
          })}
        </ul>
      )}
      {open.length > suggestions.length && <p className="mt-2 text-[13px] text-warn-fg">{open.length - suggestions.length} vakter fikk ingen kandidat.</p>}
      <div className="mt-5 flex justify-end gap-2">
        <Button onClick={onClose}>Avbryt</Button>
        <Button
          variant="primary"
          disabled={pending || chosen.size === 0}
          onClick={() =>
            start(async () => {
              const r = await assignShifts(suggestions.filter((s) => chosen.has(s.shiftId)).map((s) => ({ shiftId: s.shiftId, employeeId: s.employeeId })));
              toast(r.message ?? "", r.ok ? "ok" : "error");
              router.refresh();
              onClose();
            })
          }
        >
          {pending && <Loader2 className="size-4 animate-spin" />}
          Bruk {chosen.size} forslag
        </Button>
      </div>
    </Modal>
  );
}
