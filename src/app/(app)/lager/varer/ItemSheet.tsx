"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/Switch";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { formatKr, oreToInput, parseKr } from "@/lib/format";
import { UNITS, formatQty, numToInput, parseNum } from "@/lib/stock";
import type { Catalog, CatalogItem } from "@/lib/data/stock";
import { saveItem, saveItemLevels } from "../actions";

function F({ label, htmlFor, hint, children, className }: { label: string; htmlFor?: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-ink">{label}</label>
      {children}
      {hint && <p className="mt-1 text-[12px] text-muted">{hint}</p>}
    </div>
  );
}

export function ItemSheet({ item, catalog, isAdmin, isManager, onClose }: { item: CatalogItem | null; catalog: Catalog; isAdmin: boolean; isManager: boolean; onClose: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [v, setV] = useState(() => ({
    epd_nr: item?.epd_nr ?? "",
    article_no: item?.article_no ?? "",
    gtin: item?.gtin ?? "",
    name: item?.name ?? "",
    category_id: item?.category_id ?? "",
    producer_id: item?.producer_id ?? "",
    supplier_id: item?.supplier_id ?? "",
    supplier_article_no: item?.supplier_article_no ?? "",
    base_unit: item?.base_unit ?? "stk",
    order_unit_name: item?.order_unit_name ?? "kartong",
    order_unit_factor: item ? numToInput(item.order_unit_factor) : "1",
    price: item?.price_ore != null ? oreToInput(item.price_ore) : "",
    lead_time_days: String(item?.lead_time_days ?? 2),
    note: item?.note ?? "",
    is_active: item?.is_active ?? true,
  }));
  const [lv, setLv] = useState(() => ({ min: numToInput(item?.min_qty), max: numToInput(item?.max_qty), shelf: item?.shelf ?? "" }));
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => setV((s) => ({ ...s, [k]: val }));
  const ro = !isAdmin || pending;
  const factor = parseNum(v.order_unit_factor);
  const priceOre = v.price.trim() ? parseKr(v.price) : null;
  const unitCost = factor && priceOre !== null ? priceOre / factor : null;
  const suppliers = catalog.suppliers.filter((s) => s.is_supplier && (s.is_active || s.id === v.supplier_id));
  const producers = catalog.suppliers.filter((s) => s.is_producer && (s.is_active || s.id === v.producer_id));
  const levelsDirty = item && (lv.min !== numToInput(item.min_qty) || lv.max !== numToInput(item.max_qty) || lv.shelf !== (item.shelf ?? ""));

  function save() {
    setError(null);
    if (!factor || factor <= 0) return setError("Omregningen må være et tall større enn 0, f.eks. 12 eller 2,5.");
    if (v.price.trim() && priceOre === null) return setError("Skriv innpris som et tall, f.eks. 649 eller 649,50.");
    const lead = parseNum(v.lead_time_days);
    const min = parseNum(lv.min);
    const max = parseNum(lv.max);
    if ((lv.min && min === null) || (lv.max && max === null)) return setError("Min og ønsket beholdning må være tall.");
    start(async () => {
      const r = await saveItem({
        id: item?.id,
        epd_nr: v.epd_nr,
        article_no: v.article_no,
        gtin: v.gtin,
        name: v.name,
        category_id: v.category_id || null,
        producer_id: v.producer_id || null,
        supplier_id: v.supplier_id || null,
        supplier_article_no: v.supplier_article_no,
        base_unit: v.base_unit,
        order_unit_name: v.order_unit_name,
        order_unit_factor: factor,
        price_ore: priceOre,
        lead_time_days: lead === null ? 0 : Math.round(lead),
        note: v.note,
        is_active: v.is_active,
      });
      if (!r.ok) return setError(r.message ?? "Kunne ikke lagre.");
      if (!item || levelsDirty) {
        if (min !== null || max !== null || lv.shelf.trim()) {
          const l = await saveItemLevels(r.id!, min, max, lv.shelf);
          if (!l.ok) return setError(l.message ?? "Kunne ikke lagre min/maks.");
        }
      }
      toast(r.message ?? "Lagret.");
      router.refresh();
      onClose();
    });
  }

  function saveLevels() {
    setError(null);
    const min = parseNum(lv.min);
    const max = parseNum(lv.max);
    if ((lv.min && min === null) || (lv.max && max === null)) return setError("Min og ønsket beholdning må være tall.");
    start(async () => {
      const r = await saveItemLevels(item!.id, min, max, lv.shelf);
      if (!r.ok) return setError(r.message ?? "Kunne ikke lagre.");
      toast(r.message ?? "Lagret.");
      router.refresh();
      onClose();
    });
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={item ? item.name : "Ny vare"}
      subtitle={item ? [item.article_no && `Art.nr ${item.article_no}`, item.epd_nr && `EPD ${item.epd_nr}`].filter(Boolean).join(" · ") || undefined : undefined}
      width="max-w-2xl"
      footer={
        isAdmin ? (
          <div className="flex items-center justify-end gap-2">
            <Button onClick={onClose}>Avbryt</Button>
            <Button variant="primary" onClick={save} disabled={pending}>
              {pending && <Loader2 className="size-4 animate-spin" />} Lagre
            </Button>
          </div>
        ) : isManager && item ? (
          <div className="flex items-center justify-end gap-2">
            <Button onClick={onClose}>Lukk</Button>
            <Button variant="primary" onClick={saveLevels} disabled={pending || !levelsDirty}>
              {pending && <Loader2 className="size-4 animate-spin" />} Lagre min/maks
            </Button>
          </div>
        ) : undefined
      }
    >
      <div className="space-y-6">
        {!isAdmin && (
          <p className="rounded-xl bg-card-muted p-3 text-[13px] text-muted">
            Bare Full tilgang kan endre varer, priser og leverandører.{isManager ? " Som leder kan du endre min/maks for dette stedet." : ""}
          </p>
        )}

        <fieldset className="grid gap-4 sm:grid-cols-2">
          <F label="Varenavn" htmlFor="name" className="sm:col-span-2">
            <input id="name" className={inputClass} value={v.name} onChange={(e) => set("name", e.target.value)} disabled={ro} maxLength={200} />
          </F>
          <F label="Vårt art.nr" htmlFor="article_no">
            <input id="article_no" className={cn(inputClass, "font-mono")} value={v.article_no} onChange={(e) => set("article_no", e.target.value)} disabled={ro} maxLength={50} />
          </F>
          <F label="EPD-nr" htmlFor="epd" hint="Fra Tradesolution/EPD. Bare siffer.">
            <input id="epd" inputMode="numeric" className={cn(inputClass, "font-mono")} value={v.epd_nr} onChange={(e) => set("epd_nr", e.target.value.replace(/\D/g, ""))} disabled={ro} maxLength={14} />
          </F>
          <F label="Kategori" htmlFor="category">
            <select id="category" className={inputClass} value={v.category_id} onChange={(e) => set("category_id", e.target.value)} disabled={ro}>
              <option value="">Uten kategori</option>
              {catalog.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </F>
          <F label="Produsent" htmlFor="producer">
            <select id="producer" className={inputClass} value={v.producer_id} onChange={(e) => set("producer_id", e.target.value)} disabled={ro}>
              <option value="">Ikke valgt</option>
              {producers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </F>
          <F label="Strekkode (GTIN/EAN)" htmlFor="gtin" hint="Valgfritt. Brukes til skanning senere.">
            <input id="gtin" inputMode="numeric" className={cn(inputClass, "font-mono")} value={v.gtin} onChange={(e) => set("gtin", e.target.value.replace(/\D/g, ""))} disabled={ro} maxLength={14} />
          </F>
        </fieldset>

        <fieldset className="space-y-4 rounded-2xl border border-line p-4">
          <legend className="px-1 text-sm font-medium text-ink">Enheter</legend>
          <div className="grid gap-4 sm:grid-cols-3">
            <F label="Grunnenhet" htmlFor="base_unit" hint="Beholdningen telles i denne.">
              <select id="base_unit" className={inputClass} value={v.base_unit} onChange={(e) => set("base_unit", e.target.value as typeof v.base_unit)} disabled={ro}>
                {UNITS.map((u) => <option key={u.value} value={u.value}>{u.label}</option>)}
              </select>
            </F>
            <F label="Bestillingsenhet" htmlFor="order_unit">
              <input id="order_unit" className={inputClass} value={v.order_unit_name} onChange={(e) => set("order_unit_name", e.target.value)} disabled={ro} placeholder="kartong, kolli, sekk" maxLength={30} />
            </F>
            <F label={`Antall ${v.base_unit} per ${v.order_unit_name || "enhet"}`} htmlFor="factor">
              <input id="factor" inputMode="decimal" className={cn(inputClass, "tabular", v.order_unit_factor && !factor && "border-crit-fg")} value={v.order_unit_factor} onChange={(e) => set("order_unit_factor", e.target.value)} disabled={ro} />
            </F>
          </div>
          {factor ? (
            <p className="text-[13px] text-muted">
              1 {v.order_unit_name || "bestillingsenhet"} = {formatQty(factor)} {v.base_unit}
            </p>
          ) : null}
        </fieldset>

        <fieldset className="grid gap-4 sm:grid-cols-2">
          <F label="Leverandør" htmlFor="supplier">
            <select id="supplier" className={inputClass} value={v.supplier_id} onChange={(e) => set("supplier_id", e.target.value)} disabled={ro}>
              <option value="">Ikke valgt</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </F>
          <F label="Leverandørens art.nr" htmlFor="sup_art">
            <input id="sup_art" className={cn(inputClass, "font-mono")} value={v.supplier_article_no} onChange={(e) => set("supplier_article_no", e.target.value)} disabled={ro} maxLength={100} />
          </F>
          <F label={`Innpris per ${v.order_unit_name || "bestillingsenhet"}`} htmlFor="price" hint={unitCost !== null ? `= ${formatKr(Math.round(unitCost))} per ${v.base_unit} (eks. mva)` : "Eks. mva."}>
            <div className="relative">
              <input id="price" inputMode="decimal" className={cn(inputClass, "pr-9 tabular", v.price.trim() && priceOre === null && "border-crit-fg")} value={v.price} onChange={(e) => set("price", e.target.value)} disabled={ro} placeholder="0,00" />
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted">kr</span>
            </div>
          </F>
          <F label="Leveringstid" htmlFor="lead">
            <div className="relative">
              <input id="lead" inputMode="numeric" className={cn(inputClass, "pr-14 tabular")} value={v.lead_time_days} onChange={(e) => set("lead_time_days", e.target.value.replace(/\D/g, ""))} disabled={ro} />
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted">dager</span>
            </div>
          </F>
        </fieldset>

        <fieldset className="space-y-4 rounded-2xl border border-line p-4">
          <legend className="px-1 text-sm font-medium text-ink">Beholdning på dette stedet</legend>
          <div className="grid gap-4 sm:grid-cols-3">
            <F label="Minimum" htmlFor="min" hint="Under dette: bestill.">
              <div className="relative">
                <input id="min" inputMode="decimal" className={cn(inputClass, "pr-12 tabular")} value={lv.min} onChange={(e) => setLv({ ...lv, min: e.target.value })} disabled={!isManager || pending} />
                <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted">{v.base_unit}</span>
              </div>
            </F>
            <F label="Ønsket beholdning" htmlFor="max" hint="Fyll opp til dette.">
              <div className="relative">
                <input id="max" inputMode="decimal" className={cn(inputClass, "pr-12 tabular")} value={lv.max} onChange={(e) => setLv({ ...lv, max: e.target.value })} disabled={!isManager || pending} />
                <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted">{v.base_unit}</span>
              </div>
            </F>
            <F label="Plassering" htmlFor="shelf" hint="F.eks. «Kjøl 2, hylle 3».">
              <input id="shelf" className={inputClass} value={lv.shelf} onChange={(e) => setLv({ ...lv, shelf: e.target.value })} disabled={!isManager || pending} maxLength={100} />
            </F>
          </div>
        </fieldset>

        <F label="Notat" htmlFor="note">
          <textarea id="note" rows={3} className={cn(inputClass, "h-auto py-2")} value={v.note} onChange={(e) => set("note", e.target.value)} disabled={ro} maxLength={2000} />
        </F>

        <div className="rounded-2xl bg-card-muted p-4">
          <Switch checked={v.is_active} onChange={(x) => set("is_active", x)} disabled={ro} label="Aktiv" description="Inaktive varer skjules i telling, forslag og nye bestillinger, men historikken beholdes." />
        </div>

        {error && <p role="alert" className="rounded-xl bg-crit-bg p-3 text-sm text-crit-fg">{error}</p>}
      </div>
    </Sheet>
  );
}
