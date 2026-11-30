"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, X } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/Switch";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { TimeSelect } from "@/components/forms/TimeSelect";
import { oreToInput, parseKr } from "@/lib/format";
import { ORDER_METHODS, WEEKDAYS, slotText, type DeliverySlot } from "@/lib/stock";
import type { CatalogSupplier } from "@/lib/data/stock";
import { saveSupplier } from "../actions";

function F({ label, htmlFor, hint, children, className }: { label: string; htmlFor?: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-ink">{label}</label>
      {children}
      {hint && <p className="mt-1 text-[12px] text-muted">{hint}</p>}
    </div>
  );
}

export function SupplierSheet({ supplier, isAdmin, onClose }: { supplier: CatalogSupplier | null; isAdmin: boolean; onClose: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [v, setV] = useState(() => ({
    name: supplier?.name ?? "",
    is_supplier: supplier?.is_supplier ?? true,
    is_producer: supplier?.is_producer ?? false,
    contact_name: supplier?.contact_name ?? "",
    phone: supplier?.phone ?? "",
    email: supplier?.email ?? "",
    order_email: supplier?.order_email ?? "",
    customer_number: supplier?.customer_number ?? "",
    order_method: supplier?.order_method ?? "epost",
    portal_url: supplier?.portal_url ?? "",
    min_order: supplier?.min_order_ore != null ? oreToInput(supplier.min_order_ore) : "",
    note: supplier?.note ?? "",
    is_active: supplier?.is_active ?? true,
  }));
  const [slots, setSlots] = useState<DeliverySlot[]>(() => (supplier?.slots ?? []).map((s) => ({ order_weekday: s.order_weekday, order_cutoff: s.order_cutoff.slice(0, 5), delivery_weekday: s.delivery_weekday })));
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => setV((s) => ({ ...s, [k]: val }));
  const ro = !isAdmin || pending;
  const minOrder = v.min_order.trim() ? parseKr(v.min_order) : null;

  function save() {
    setError(null);
    if (v.min_order.trim() && minOrder === null) return setError("Skriv minste ordreverdi som et tall, f.eks. 1500.");
    start(async () => {
      const r = await saveSupplier({ id: supplier?.id, ...v, min_order_ore: minOrder, slots });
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
      title={supplier ? supplier.name : "Ny leverandør"}
      width="max-w-2xl"
      footer={
        isAdmin ? (
          <div className="flex justify-end gap-2">
            <Button onClick={onClose}>Avbryt</Button>
            <Button variant="primary" onClick={save} disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />} Lagre</Button>
          </div>
        ) : undefined
      }
    >
      <div className="space-y-6">
        {!isAdmin && <p className="rounded-xl bg-card-muted p-3 text-[13px] text-muted">Bare Full tilgang kan endre leverandører.</p>}

        <fieldset className="grid gap-4 sm:grid-cols-2">
          <F label="Navn" htmlFor="name" className="sm:col-span-2">
            <input id="name" className={inputClass} value={v.name} onChange={(e) => set("name", e.target.value)} disabled={ro} maxLength={200} />
          </F>
          <div className="flex flex-wrap gap-4 sm:col-span-2">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={v.is_supplier} onChange={(e) => set("is_supplier", e.target.checked)} disabled={ro} className="size-4 accent-[var(--accent)]" />
              Leverandør (vi bestiller herfra)
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={v.is_producer} onChange={(e) => set("is_producer", e.target.checked)} disabled={ro} className="size-4 accent-[var(--accent)]" />
              Produsent
            </label>
          </div>
          <F label="Kontaktperson" htmlFor="contact">
            <input id="contact" className={inputClass} value={v.contact_name} onChange={(e) => set("contact_name", e.target.value)} disabled={ro} />
          </F>
          <F label="Telefon" htmlFor="phone">
            <input id="phone" type="tel" className={inputClass} value={v.phone} onChange={(e) => set("phone", e.target.value)} disabled={ro} />
          </F>
          <F label="E-post" htmlFor="email">
            <input id="email" type="email" className={inputClass} value={v.email} onChange={(e) => set("email", e.target.value)} disabled={ro} />
          </F>
          <F label="Vårt kundenummer hos dem" htmlFor="custno">
            <input id="custno" className={cn(inputClass, "font-mono")} value={v.customer_number} onChange={(e) => set("customer_number", e.target.value)} disabled={ro} />
          </F>
        </fieldset>

        {v.is_supplier && (
          <>
            <fieldset className="space-y-4 rounded-2xl border border-line p-4">
              <legend className="px-1 text-sm font-medium text-ink">Bestilling</legend>
              <div className="flex flex-wrap gap-2">
                {ORDER_METHODS.map((m) => (
                  <label key={m.value} className={cn("inline-flex h-9 cursor-pointer items-center rounded-xl border px-3 text-sm", v.order_method === m.value ? "border-accent bg-ok-bg text-ok-fg" : "border-line text-muted hover:text-ink", ro && "cursor-not-allowed opacity-60")}>
                    <input type="radio" name="method" className="sr-only" checked={v.order_method === m.value} onChange={() => set("order_method", m.value)} disabled={ro} />
                    {m.label}
                  </label>
                ))}
              </div>
              {v.order_method === "epost" && (
                <F label="E-post for bestillinger" htmlFor="order_email" hint="Tom = vanlig e-post over.">
                  <input id="order_email" type="email" className={inputClass} value={v.order_email} onChange={(e) => set("order_email", e.target.value)} disabled={ro} placeholder={v.email || "ordre@leverandor.no"} />
                </F>
              )}
              {v.order_method === "portal" && (
                <F label="Lenke til nettportalen" htmlFor="portal">
                  <input id="portal" type="url" className={inputClass} value={v.portal_url} onChange={(e) => set("portal_url", e.target.value)} disabled={ro} placeholder="https://" />
                </F>
              )}
              <F label="Minste ordreverdi" htmlFor="minorder" hint="Eks. mva. Tomt = ingen.">
                <div className="relative sm:w-48">
                  <input id="minorder" inputMode="decimal" className={cn(inputClass, "pr-9 tabular")} value={v.min_order} onChange={(e) => set("min_order", e.target.value)} disabled={ro} />
                  <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted">kr</span>
                </div>
              </F>
            </fieldset>

            <fieldset className="space-y-3 rounded-2xl border border-line p-4">
              <legend className="px-1 text-sm font-medium text-ink">Bestillingsfrister og leveringsdager</legend>
              {slots.length === 0 && <p className="text-sm text-muted">Ingen faste dager. Legg til for å få neste frist i bestillingsforslaget.</p>}
              {slots.map((s, i) => (
                <div key={i} className="rounded-xl bg-card-muted p-3">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="text-muted">Bestill innen</span>
                    <TimeSelect value={s.order_cutoff} onChange={(x) => setSlots(slots.map((y, j) => (j === i ? { ...y, order_cutoff: x } : y)))} label="Frist" disabled={ro} />
                    <select className={cn(inputClass, "h-9 w-auto")} value={s.order_weekday} onChange={(e) => setSlots(slots.map((y, j) => (j === i ? { ...y, order_weekday: Number(e.target.value) } : y)))} disabled={ro} aria-label="Bestillingsdag">
                      {WEEKDAYS.map((d, k) => <option key={d} value={k + 1}>{d}</option>)}
                    </select>
                    <span className="text-muted">→ levering</span>
                    <select className={cn(inputClass, "h-9 w-auto")} value={s.delivery_weekday} onChange={(e) => setSlots(slots.map((y, j) => (j === i ? { ...y, delivery_weekday: Number(e.target.value) } : y)))} disabled={ro} aria-label="Leveringsdag">
                      {WEEKDAYS.map((d, k) => <option key={d} value={k + 1}>{d}</option>)}
                    </select>
                    {!ro && (
                      <button type="button" onClick={() => setSlots(slots.filter((_, j) => j !== i))} className="ml-auto rounded-lg p-1.5 text-muted hover:bg-card hover:text-crit-fg" aria-label="Fjern">
                        <X className="size-4" />
                      </button>
                    )}
                  </div>
                  <p className="mt-1.5 text-[12px] text-muted">{slotText(s)}</p>
                </div>
              ))}
              {!ro && (
                <Button variant="ghost" onClick={() => setSlots([...slots, { order_weekday: 2, order_cutoff: "12:00", delivery_weekday: 4 }])}>
                  <Plus className="size-4" /> Legg til frist
                </Button>
              )}
            </fieldset>
          </>
        )}

        <F label="Notat" htmlFor="note">
          <textarea id="note" rows={3} className={cn(inputClass, "h-auto py-2")} value={v.note} onChange={(e) => set("note", e.target.value)} disabled={ro} maxLength={2000} />
        </F>
        <div className="rounded-2xl bg-card-muted p-4">
          <Switch checked={v.is_active} onChange={(x) => set("is_active", x)} disabled={ro} label="Aktiv" description="Inaktive leverandører kan ikke velges på nye bestillinger." />
        </div>
        {error && <p role="alert" className="rounded-xl bg-crit-bg p-3 text-sm text-crit-fg">{error}</p>}
      </div>
    </Sheet>
  );
}
