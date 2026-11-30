"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Search } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { formatQty, parseNum } from "@/lib/stock";
import { addMovement } from "@/app/(app)/lager/actions";

export type MovementKind = "svinn" | "intern" | "mottak";
type Item = { id: string; name: string; base_unit: string; order_unit_name: string; order_unit_factor: number; article_no: string | null; on_hand?: number };

const TITLE: Record<MovementKind, string> = { svinn: "Registrer svinn", intern: "Registrer intern bruk", mottak: "Varemottak uten bestilling" };
const REASONS: Record<MovementKind, string[]> = {
  svinn: ["Gått ut på dato", "Ødelagt", "Feil temperatur", "Kastet etter tilbereding"],
  intern: ["Personalmat", "Smaksprøver", "Opplæring", "Rengjøring"],
  mottak: ["Kjøpt i butikk", "Levert uten bestilling", "Overført fra annet sted"],
};

export function MovementModal({ kind, items, item, onClose }: { kind: MovementKind; items: Item[]; item?: Item | null; onClose: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [selected, setSelected] = useState<Item | null>(item ?? null);
  const [query, setQuery] = useState("");
  const [qty, setQty] = useState("");
  const [unit, setUnit] = useState<"base" | "order">("base");
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 8);
    return items.filter((i) => i.name.toLowerCase().includes(q) || i.article_no?.toLowerCase().includes(q)).slice(0, 8);
  }, [items, query]);

  const n = parseNum(qty);
  const baseQty = n === null || !selected ? null : unit === "order" ? n * selected.order_unit_factor : n;

  function save() {
    setError(null);
    if (!selected) return setError("Velg vare.");
    if (!baseQty || baseQty <= 0) return setError("Skriv antall, f.eks. 2 eller 0,5.");
    start(async () => {
      const r = await addMovement({ item_id: selected.id, type: kind, qty: baseQty, comment });
      if (!r.ok) return setError(r.message ?? "Kunne ikke registrere.");
      toast(r.message ?? "Registrert.");
      router.refresh();
      onClose();
    });
  }

  return (
    <Modal open onClose={onClose} title={TITLE[kind]}>
      <div className="space-y-4">
        {!selected ? (
          <div>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
              <input autoFocus className={cn(inputClass, "pl-9")} placeholder="Søk vare eller art.nr" value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            <ul className="mt-2 max-h-64 divide-y divide-line overflow-y-auto rounded-xl border border-line">
              {matches.map((i) => (
                <li key={i.id}>
                  <button type="button" onClick={() => setSelected(i)} className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-card-muted">
                    <span className="text-ink">{i.name}</span>
                    {i.on_hand !== undefined && <span className="text-[12px] text-muted tabular">{formatQty(i.on_hand)} {i.base_unit}</span>}
                  </button>
                </li>
              ))}
              {matches.length === 0 && <li className="px-3 py-3 text-sm text-muted">Ingen treff.</li>}
            </ul>
          </div>
        ) : (
          <div className="flex items-center justify-between rounded-xl bg-card-muted px-3 py-2">
            <div>
              <p className="text-sm font-medium text-ink">{selected.name}</p>
              {selected.on_hand !== undefined && <p className="text-[12px] text-muted">Beholdning: {formatQty(selected.on_hand)} {selected.base_unit}</p>}
            </div>
            {!item && <button type="button" onClick={() => setSelected(null)} className="text-[13px] text-accent hover:underline">Bytt</button>}
          </div>
        )}

        {selected && (
          <>
            <div>
              <label htmlFor="mv-qty" className="mb-1.5 block text-sm font-medium text-ink">Antall</label>
              <div className="flex gap-2">
                <input id="mv-qty" autoFocus inputMode="decimal" className={cn(inputClass, "tabular", qty && n === null && "border-crit-fg")} value={qty} onChange={(e) => setQty(e.target.value)} placeholder="0" />
                {selected.order_unit_factor !== 1 ? (
                  <select className={cn(inputClass, "w-auto")} value={unit} onChange={(e) => setUnit(e.target.value as "base" | "order")} aria-label="Enhet">
                    <option value="base">{selected.base_unit}</option>
                    <option value="order">{selected.order_unit_name}</option>
                  </select>
                ) : (
                  <span className="flex items-center px-2 text-sm text-muted">{selected.base_unit}</span>
                )}
              </div>
              {unit === "order" && baseQty ? <p className="mt-1 text-[12px] text-muted">= {formatQty(baseQty)} {selected.base_unit}</p> : null}
            </div>
            <div>
              <label htmlFor="mv-comment" className="mb-1.5 block text-sm font-medium text-ink">{kind === "svinn" ? "Årsak" : "Kommentar"}</label>
              <div className="mb-2 flex flex-wrap gap-1.5">
                {REASONS[kind].map((r) => (
                  <button key={r} type="button" onClick={() => setComment(r)} className={cn("h-7 rounded-lg border px-2 text-[12px]", comment === r ? "border-accent bg-ok-bg text-ok-fg" : "border-line text-muted hover:text-ink")}>
                    {r}
                  </button>
                ))}
              </div>
              <input id="mv-comment" className={inputClass} value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} />
            </div>
          </>
        )}
        {error && <p role="alert" className="text-sm text-crit-fg">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Avbryt</Button>
          <Button variant="primary" onClick={save} disabled={pending || !selected}>
            {pending && <Loader2 className="size-4 animate-spin" />} Registrer
          </Button>
        </div>
      </div>
    </Modal>
  );
}
