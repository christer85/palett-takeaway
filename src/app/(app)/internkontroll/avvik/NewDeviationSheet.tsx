"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { CATEGORY, CATEGORY_HINT, SEVERITY, fromLocalInput, toLocalInput, type IkCategory, type IkSeverity } from "@/lib/ik";
import type { IkContext } from "@/lib/data/ik";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { createDeviation } from "../actions";
import { WhoPicker } from "@/components/ik/WhoPicker";
import { PhotoPicker, uploadDeviationFiles } from "./PhotoPicker";

const label = "mb-1.5 block text-sm font-medium";

export function NewDeviationSheet({ ctx, onClose, onCreated }: { ctx: Pick<IkContext, "isManager" | "employees" | "isKitchen" | "staff">; onClose: () => void; onCreated: (id: string) => void }) {
  const [who, setWho] = useState("");
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<IkCategory | null>(null);
  const [severity, setSeverity] = useState<IkSeverity>("middels");
  const [description, setDescription] = useState("");
  const [place, setPlace] = useState("");
  const [when, setWhen] = useState(() => toLocalInput());
  const [immediate, setImmediate] = useState("");
  const [responsible, setResponsible] = useState("");
  const [due, setDue] = useState("");
  const [person, setPerson] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return setError("Skriv en kort overskrift.");
    if (!category) return setError("Velg hva avviket gjelder.");
    if (ctx.isKitchen && !who) return setError("Velg navnet ditt under «Meldt av».");
    setError(null);
    start(async () => {
      const r = await createDeviation({
        title,
        category,
        severity,
        description,
        place,
        occurred_at: fromLocalInput(when),
        immediate_action: immediate,
        responsible_id: responsible || null,
        due_date: due || null,
        person_involved: person,
        performed_by: who || null,
      });
      if (!r.ok || !r.id) return setError(r.message);
      if (files.length) {
        const u = await uploadDeviationFiles(r.locationId!, r.id, files);
        if (!u.ok) toast(u.message, "error");
      }
      toast(r.message);
      router.refresh();
      onCreated(r.id);
    });
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title="Nytt avvik"
      subtitle="Si fra om noe som gikk galt eller kunne gått galt."
      footer={
        <>
          <Button type="button" onClick={onClose} className="h-11 flex-1 sm:flex-none">Avbryt</Button>
          <Button type="submit" form="new-deviation" variant="primary" disabled={pending} className="h-11 flex-1 sm:ml-auto sm:flex-none">
            {pending && <Loader2 className="size-4 animate-spin" />} Send inn
          </Button>
        </>
      }
    >
      <form id="new-deviation" onSubmit={submit} className="space-y-5">
        <div>
          <span className={label}>Hva gjelder det?</span>
          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(CATEGORY) as IkCategory[]).map((c) => (
              <button type="button" key={c} onClick={() => setCategory(c)} aria-pressed={category === c}
                className={cn("rounded-2xl border p-3 text-left transition-colors",
                  category === c ? "border-accent bg-accent/10" : "border-line hover:bg-card-muted")}>
                <span className="block text-sm font-semibold">{CATEGORY[c]}</span>
                <span className="mt-0.5 block text-[12px] leading-snug text-muted">{CATEGORY_HINT[c]}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="d-title" className={label}>Kort overskrift</label>
          <input id="d-title" className={inputClass + " h-11"} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} placeholder="F.eks. «Kuttet meg på mandolinen»" />
        </div>

        <div>
          <label htmlFor="d-desc" className={label}>Hva skjedde?</label>
          <textarea id="d-desc" rows={4} className={cn(inputClass, "h-auto py-2")} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={5000} />
        </div>

        <div>
          <span className={label}>Hvor alvorlig?</span>
          <div className="grid grid-cols-4 gap-1 rounded-xl bg-card-muted p-1">
            {(Object.keys(SEVERITY) as IkSeverity[]).map((s) => (
              <button type="button" key={s} onClick={() => setSeverity(s)} aria-pressed={severity === s}
                className={cn("rounded-lg py-2 text-[13px] font-medium", severity === s ? "bg-card text-ink shadow-sm" : "text-muted")}>
                {SEVERITY[s].label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="d-when" className={label}>Når</label>
            <input id="d-when" type="datetime-local" className={inputClass + " h-11"} value={when} max={toLocalInput()} onChange={(e) => setWhen(e.target.value)} />
          </div>
          <div>
            <label htmlFor="d-place" className={label}>Hvor</label>
            <input id="d-place" className={inputClass + " h-11"} value={place} onChange={(e) => setPlace(e.target.value)} maxLength={200} placeholder="F.eks. kjøkkenet" />
          </div>
        </div>

        <div>
          <label htmlFor="d-imm" className={label}>Hva ble gjort med en gang?</label>
          <textarea id="d-imm" rows={2} className={cn(inputClass, "h-auto py-2")} value={immediate} onChange={(e) => setImmediate(e.target.value)} maxLength={2000} placeholder="Strakstiltak, f.eks. «Kastet varene»" />
        </div>

        {ctx.isKitchen && <WhoPicker staff={ctx.staff} value={who} onChange={setWho} required label="Meldt av" id="d-who" />}

        <div>
          <span className={label}>Bilder</span>
          <PhotoPicker files={files} onChange={setFiles} />
        </div>

        {ctx.isManager && (
          <fieldset className="space-y-3 rounded-2xl border border-line p-4">
            <legend className="px-1 text-[13px] font-medium text-muted">Oppfølging (leder)</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="d-resp" className={label}>Ansvarlig</label>
                <select id="d-resp" className={inputClass} value={responsible} onChange={(e) => setResponsible(e.target.value)}>
                  <option value="">Ikke valgt</option>
                  {ctx.employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="d-due" className={label}>Frist</label>
                <input id="d-due" type="date" className={inputClass} value={due} onChange={(e) => setDue(e.target.value)} />
              </div>
            </div>
            <div>
              <label htmlFor="d-person" className={label}>Gjelder person</label>
              <input id="d-person" className={inputClass} value={person} onChange={(e) => setPerson(e.target.value)} maxLength={200} />
              <p className="mt-1 text-[12px] text-muted">Vises bare for ledere. Fyll ut bare når det trengs.</p>
            </div>
          </fieldset>
        )}

        {error && <p role="alert" className="text-sm text-crit-fg">{error}</p>}
      </form>
    </Sheet>
  );
}
