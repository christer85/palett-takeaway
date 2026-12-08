"use client";

import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";

export type Staff = { id: string; name: string; on_shift: boolean };

/**
 * «Hvem er du?» / «Utført av»: velg medarbeider. De som har vakt i dag står øverst.
 * På kjøkkenets felles innlogging er valget påkrevd.
 */
export function WhoPicker({ staff, value, onChange, required, label = "Utført av", id = "who", className }: {
  staff: Staff[];
  value: string;
  onChange: (id: string) => void;
  required?: boolean;
  label?: string;
  id?: string;
  className?: string;
}) {
  const onShift = staff.filter((s) => s.on_shift);
  const rest = staff.filter((s) => !s.on_shift);
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label} {required ? "" : <span className="font-normal text-muted">(valgfritt)</span>}
      </label>
      <select id={id} className={cn(inputClass, "h-11", required && !value && "border-warn-fg")} value={value} onChange={(e) => onChange(e.target.value)} required={required}>
        <option value="">{required ? "Velg navnet ditt" : "—"}</option>
        {onShift.length > 0 && (
          <optgroup label="På vakt i dag">
            {onShift.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </optgroup>
        )}
        {rest.length > 0 && (
          <optgroup label={onShift.length ? "Andre" : "Medarbeidere"}>
            {rest.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </optgroup>
        )}
      </select>
    </div>
  );
}

/** Navn som skal vises på en registrering: medarbeideren som utførte, ellers brukeren som registrerte. */
export const whoName = (performedBy: string | null | undefined, createdBy: string | null | undefined, staff: Staff[], users: Record<string, string>) =>
  (performedBy && staff.find((s) => s.id === performedBy)?.name) || users[createdBy ?? ""] || "–";
