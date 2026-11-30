"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Layers, Loader2, Plus, Trash2, X } from "lucide-react";
import type { Menu, MenuOptionGroup } from "@/lib/data/menu";
import { formatKr, oreToInput, parseKr } from "@/lib/format";
import { Sheet } from "@/components/ui/Sheet";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { deleteOptionGroup, saveOptionGroup } from "../actions";
import { AllergenChips } from "@/components/menu/AllergenChips";

type Draft = {
  id?: string;
  name: string;
  min_select: number;
  max_select: number;
  options: { id?: string; name: string; price: string; is_default: boolean; is_sold_out: boolean; allergens: string[] }[];
};

const toDraft = (g?: MenuOptionGroup): Draft =>
  g
    ? {
        id: g.id,
        name: g.name,
        min_select: g.min_select,
        max_select: g.max_select,
        options: g.options.map((o) => ({ id: o.id, name: o.name, price: oreToInput(o.price_delta_ore), is_default: o.is_default, is_sold_out: o.is_sold_out, allergens: o.allergens ?? [] })),
      }
    : { name: "", min_select: 0, max_select: 1, options: [{ name: "", price: "0", is_default: false, is_sold_out: false, allergens: [] }] };

/** Tilvalg og varianter, f.eks. «Velg protein» (+35 kr), «Størrelse», «Ekstra saus». */
export function OptionsPanel({ menu, canEdit, onClose }: { menu: Menu; canEdit: boolean; onClose: () => void }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const usage = (id: string) => menu.productOptionGroups.filter((l) => l.option_group_id === id).length;

  if (!draft) {
    return (
      <Sheet
        open
        onClose={onClose}
        title="Tilvalg og varianter"
        subtitle="Grupper med valg og pristillegg som kan brukes på flere produkter"
        footer={canEdit ? <Button variant="primary" className="ml-auto" onClick={() => setDraft(toDraft())}><Plus className="size-4" />Ny gruppe</Button> : undefined}
      >
        {menu.optionGroups.length === 0 ? (
          <EmptyState icon={Layers} title="Ingen tilvalg ennå" text="Lag f.eks. «Velg protein» eller «Størrelse» med pristillegg." />
        ) : (
          <ul className="space-y-2">
            {menu.optionGroups.map((g) => (
              <li key={g.id}>
                <button onClick={() => setDraft(toDraft(g))} className="w-full rounded-2xl border border-line p-4 text-left hover:bg-card-muted">
                  <span className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-ink">{g.name}</span>
                    <Badge tone={g.min_select > 0 ? "warn" : "off"} dot={false}>
                      {g.min_select > 0 ? `Velg ${g.min_select === g.max_select ? g.min_select : `${g.min_select}–${g.max_select}`}` : `Opptil ${g.max_select}`}
                    </Badge>
                    <span className="ml-auto text-[12px] text-muted">{usage(g.id)} produkter</span>
                  </span>
                  <span className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-muted">
                    {g.options.map((o) => (
                      <span key={o.id} className={cn(o.is_sold_out && "line-through")}>
                        {o.name}
                        {o.price_delta_ore > 0 && <span className="tabular"> +{formatKr(o.price_delta_ore)}</span>}
                      </span>
                    ))}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Sheet>
    );
  }

  const setOpt = (i: number, patch: Partial<Draft["options"][number]>) =>
    setDraft({ ...draft, options: draft.options.map((o, j) => (j === i ? { ...o, ...patch } : o)) });
  const badPrice = draft.options.some((o) => o.name.trim() && parseKr(o.price || "0") === null);

  function save() {
    setError(null);
    if (badPrice) return setError("Sjekk pristilleggene.");
    start(async () => {
      const res = await saveOptionGroup({
        id: draft!.id,
        name: draft!.name,
        min_select: draft!.min_select,
        max_select: draft!.max_select,
        options: draft!.options.map((o) => ({ id: o.id, name: o.name, price_delta_ore: parseKr(o.price || "0") ?? 0, is_default: o.is_default, is_sold_out: o.is_sold_out, allergens: o.allergens ?? [] })),
      });
      if (!res.ok) return setError(res.message ?? "Kunne ikke lagre.");
      toast(res.message ?? "Lagret.");
      setDraft(null);
      router.refresh();
    });
  }

  const dis = !canEdit || pending;

  return (
    <Sheet
      open
      onClose={onClose}
      title={draft.id ? draft.name || "Tilvalgsgruppe" : "Ny tilvalgsgruppe"}
      subtitle={
        <button onClick={() => setDraft(null)} className="inline-flex items-center gap-1 hover:text-ink">
          <ArrowLeft className="size-3.5" /> Alle tilvalg
        </button>
      }
      footer={
        canEdit ? (
          <>
            {draft.id && (
              <Button
                variant="ghost"
                className="text-crit-fg"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const res = await deleteOptionGroup(draft.id!);
                    if (!res.ok) return setError(res.message ?? "Kunne ikke slette.");
                    toast("Gruppen er slettet.");
                    setDraft(null);
                    router.refresh();
                  })
                }
              >
                <Trash2 className="size-4" />
                Slett
              </Button>
            )}
            {error && <p role="alert" className="text-sm text-crit-fg">{error}</p>}
            <div className="ml-auto flex gap-2">
              <Button onClick={() => setDraft(null)}>Avbryt</Button>
              <Button variant="primary" onClick={save} disabled={dis}>
                {pending && <Loader2 className="size-4 animate-spin" />}
                Lagre
              </Button>
            </div>
          </>
        ) : undefined
      }
    >
      <div className="space-y-5">
        <div>
          <label htmlFor="og-name" className="mb-1.5 block text-sm font-medium text-ink">Navn på gruppen</label>
          <input id="og-name" className={inputClass} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} disabled={dis} placeholder="F.eks. Velg protein" autoFocus={!draft.id} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="og-min" className="mb-1.5 block text-sm font-medium text-ink">Minst</label>
            <input id="og-min" type="number" min={0} className={inputClass} value={draft.min_select} onChange={(e) => setDraft({ ...draft, min_select: Math.max(0, Number(e.target.value)) })} disabled={dis} />
            <p className="mt-1 text-[12px] text-muted">0 = valgfritt</p>
          </div>
          <div>
            <label htmlFor="og-max" className="mb-1.5 block text-sm font-medium text-ink">Høyst</label>
            <input id="og-max" type="number" min={1} className={inputClass} value={draft.max_select} onChange={(e) => setDraft({ ...draft, max_select: Math.max(1, Number(e.target.value)) })} disabled={dis} />
          </div>
        </div>

        <fieldset>
          <legend className="mb-2 text-sm font-medium text-ink">Valg</legend>
          <ul className="space-y-2">
            {draft.options.map((o, i) => (
              <li key={o.id ?? `new-${i}`} className="rounded-2xl border border-line p-3">
                <div className="flex items-center gap-2">
                  <input aria-label="Navn på valget" className={cn(inputClass, "flex-1")} value={o.name} onChange={(e) => setOpt(i, { name: e.target.value })} disabled={dis} placeholder="F.eks. Laks" />
                  <div className="relative w-28">
                    <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted">+</span>
                    <input
                      aria-label="Pristillegg i kroner"
                      inputMode="decimal"
                      className={cn(inputClass, "pr-8 pl-6 tabular", parseKr(o.price || "0") === null && "border-crit-fg")}
                      value={o.price}
                      onChange={(e) => setOpt(i, { price: e.target.value })}
                      disabled={dis}
                    />
                    <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted">kr</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, options: draft.options.filter((_, j) => j !== i) })}
                    disabled={dis || draft.options.length === 1}
                    className="rounded-lg p-1.5 text-muted hover:bg-card-muted hover:text-crit-fg disabled:opacity-40"
                    aria-label={`Fjern ${o.name || "valg"}`}
                  >
                    <X className="size-4" />
                  </button>
                </div>
                <div className="mt-2 flex gap-4 pl-1 text-[13px] text-muted">
                  <label className="flex items-center gap-1.5">
                    <input type="checkbox" checked={o.is_default} onChange={(e) => setOpt(i, { is_default: e.target.checked })} disabled={dis} className="accent-[var(--accent)]" />
                    Forhåndsvalgt
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input type="checkbox" checked={o.is_sold_out} onChange={(e) => setOpt(i, { is_sold_out: e.target.checked })} disabled={dis} className="accent-[var(--accent)]" />
                    Utsolgt
                  </label>
                </div>
                <details className="mt-2 pl-1" open={o.allergens.length > 0}>
                  <summary className="cursor-pointer text-[13px] text-muted hover:text-ink">
                    Allergener{o.allergens.length > 0 && `: ${o.allergens.length}`}
                  </summary>
                  <div className="mt-2">
                    <AllergenChips value={o.allergens} onChange={(x) => setOpt(i, { allergens: x })} disabled={dis} size="sm" />
                  </div>
                </details>
              </li>
            ))}
          </ul>
          {canEdit && (
            <Button type="button" variant="ghost" className="mt-2" onClick={() => setDraft({ ...draft, options: [...draft.options, { name: "", price: "0", is_default: false, is_sold_out: false, allergens: [] }] })}>
              <Plus className="size-4" />
              Legg til valg
            </Button>
          )}
        </fieldset>
        {draft.id && <p className="text-[13px] text-muted">Brukes av {usage(draft.id)} produkter. Endringer gjelder alle.</p>}
      </div>
    </Sheet>
  );
}
