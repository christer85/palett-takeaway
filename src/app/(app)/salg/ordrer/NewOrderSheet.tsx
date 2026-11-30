"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Minus, Plus, Search, ShoppingBag, Trash2 } from "lucide-react";
import type { Menu, MenuProduct } from "@/lib/data/menu";
import { DELIVERY_LABEL, type DeliveryType, type SalesChannel } from "@/lib/orders";
import { formatKr, osloDateString, osloMidnight } from "@/lib/format";
import { Sheet } from "@/components/ui/Sheet";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { TimeSelect } from "@/components/forms/TimeSelect";
import { createOrder } from "../actions";

type Line = { key: string; product: MenuProduct; quantity: number; optionIds: string[] };

export function NewOrderSheet({ menu, onClose, onCreated }: { menu: Menu; onClose: () => void; onCreated: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [cat, setCat] = useState(menu.categories[0]?.id ?? "");
  const [query, setQuery] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [picking, setPicking] = useState<MenuProduct | null>(null);
  const [f, setF] = useState({
    channel: "pos" as SalesChannel,
    delivery_type: "pickup" as DeliveryType,
    customer_name: "",
    customer_phone: "",
    delivery_address: "",
    note: "",
    asap: true,
    time: "12:00",
  });

  const allOptions = useMemo(() => menu.optionGroups.flatMap((g) => g.options), [menu]);
  const groupsFor = (productId: string) => {
    const ids = menu.productOptionGroups.filter((l) => l.product_id === productId).map((l) => l.option_group_id);
    return menu.optionGroups.filter((g) => ids.includes(g.id));
  };
  const unitPrice = (l: Line) => l.product.price_ore + l.optionIds.reduce((s, id) => s + (allOptions.find((o) => o.id === id)?.price_delta_ore ?? 0), 0);
  const total = lines.reduce((s, l) => s + unitPrice(l) * l.quantity, 0);

  const q = query.trim().toLowerCase();
  const products = menu.products.filter(
    (p) => p.kind === "product" && p.is_active && p.sell_pos && (q ? p.name.toLowerCase().includes(q) : p.category_id === cat),
  );

  const add = (p: MenuProduct, optionIds: string[] = []) => {
    const key = `${p.id}:${[...optionIds].sort().join(",")}`;
    setLines((ls) => (ls.some((l) => l.key === key) ? ls.map((l) => (l.key === key ? { ...l, quantity: l.quantity + 1 } : l)) : [...ls, { key, product: p, quantity: 1, optionIds }]));
  };
  const onPick = (p: MenuProduct) => (groupsFor(p.id).length ? setPicking(p) : add(p));

  function submit() {
    setError(null);
    let requested_at: string | null = null;
    if (!f.asap) {
      const [y, m, d] = osloDateString().split("-").map(Number);
      const [h, min] = f.time.split(":").map(Number);
      requested_at = new Date(osloMidnight(y, m, d).getTime() + (h * 60 + min) * 60000).toISOString();
    }
    start(async () => {
      const res = await createOrder({
        channel: f.channel,
        delivery_type: f.delivery_type,
        customer_name: f.customer_name,
        customer_phone: f.customer_phone,
        delivery_address: f.delivery_address,
        note: f.note,
        requested_at,
        items: lines.map((l) => ({ product_id: l.product.id, quantity: l.quantity, option_ids: l.optionIds })),
      });
      if (!res.ok) return setError(res.message ?? "Kunne ikke opprette ordren.");
      toast(res.message ?? "Ordren er opprettet.");
      router.refresh();
      onCreated();
    });
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title="Ny bestilling"
      subtitle="Registrer en bestilling fra disken, telefon eller faktura"
      width="max-w-4xl"
      footer={
        <>
          {error && <p role="alert" className="text-sm text-crit-fg">{error}</p>}
          <span className="ml-auto text-sm text-muted">
            Totalt <span className="text-base font-semibold text-ink tabular">{formatKr(total)}</span>
          </span>
          <Button onClick={onClose}>Avbryt</Button>
          <Button variant="primary" onClick={submit} disabled={pending || lines.length === 0}>
            {pending && <Loader2 className="size-4 animate-spin" />}
            Send til kjøkkenet
          </Button>
        </>
      }
    >
      <div className="grid gap-6 md:grid-cols-[1fr_320px]">
        {/* Meny */}
        <div className="min-w-0">
          <div className="relative mb-3">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
            <input type="search" className={cn(inputClass, "pl-9")} placeholder="Søk etter rett" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Søk etter rett" />
          </div>
          {!q && (
            <div className="mb-3 flex flex-wrap gap-1.5">
              {menu.categories.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setCat(c.id)}
                  className={cn("rounded-full px-3 py-1 text-[13px]", c.id === cat ? "bg-accent text-accent-text" : "bg-card-muted text-muted hover:text-ink")}
                >
                  {c.name}
                </button>
              ))}
            </div>
          )}
          <ul className="grid gap-2 sm:grid-cols-2">
            {products.map((p) => (
              <li key={p.id}>
                <button
                  onClick={() => onPick(p)}
                  disabled={p.is_sold_out}
                  className="flex w-full items-center gap-2 rounded-xl border border-line p-3 text-left hover:border-accent disabled:opacity-50"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-ink">{p.name}</span>
                    <span className="text-[13px] text-muted tabular">{formatKr(p.price_ore)}</span>
                  </span>
                  {p.is_sold_out ? <Badge tone="crit">Utsolgt</Badge> : <Plus className="size-4 text-accent" />}
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* Handlekurv og kunde */}
        <div className="space-y-5">
          <section>
            <h3 className="mb-2 text-xs font-semibold tracking-wider text-muted uppercase">Bestilling</h3>
            {lines.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-line">
                <EmptyState icon={ShoppingBag} title="Tom bestilling" text="Trykk på en rett for å legge den til." />
              </div>
            ) : (
              <ul className="divide-y divide-line rounded-2xl border border-line">
                {lines.map((l) => (
                  <li key={l.key} className="flex items-center gap-2 px-3 py-2.5">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-ink">{l.product.name}</span>
                      {l.optionIds.length > 0 && (
                        <span className="block truncate text-[12px] text-muted">{l.optionIds.map((id) => allOptions.find((o) => o.id === id)?.name).join(", ")}</span>
                      )}
                    </span>
                    <span className="flex items-center gap-1">
                      <button
                        className="rounded-lg p-1 text-muted hover:bg-card-muted"
                        aria-label="Færre"
                        onClick={() => setLines((ls) => ls.flatMap((x) => (x.key !== l.key ? [x] : x.quantity > 1 ? [{ ...x, quantity: x.quantity - 1 }] : [])))}
                      >
                        {l.quantity === 1 ? <Trash2 className="size-3.5" /> : <Minus className="size-3.5" />}
                      </button>
                      <span className="w-5 text-center text-sm font-medium tabular">{l.quantity}</span>
                      <button className="rounded-lg p-1 text-muted hover:bg-card-muted" aria-label="Flere" onClick={() => setLines((ls) => ls.map((x) => (x.key === l.key ? { ...x, quantity: x.quantity + 1 } : x)))}>
                        <Plus className="size-3.5" />
                      </button>
                    </span>
                    <span className="w-16 text-right text-sm text-ink tabular">{formatKr(unitPrice(l) * l.quantity)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <label className="text-sm">
                <span className="mb-1 block font-medium text-ink">Kanal</span>
                <select className={inputClass} value={f.channel} onChange={(e) => setF({ ...f, channel: e.target.value as SalesChannel })}>
                  <option value="pos">Kasse</option>
                  <option value="web">Telefon / nett</option>
                  <option value="invoice">Faktura</option>
                </select>
              </label>
              <label className="text-sm">
                <span className="mb-1 block font-medium text-ink">Levering</span>
                <select className={inputClass} value={f.delivery_type} onChange={(e) => setF({ ...f, delivery_type: e.target.value as DeliveryType })}>
                  {Object.entries(DELIVERY_LABEL).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </label>
            </div>
            <input aria-label="Kundens navn" className={inputClass} placeholder="Navn (valgfritt)" value={f.customer_name} onChange={(e) => setF({ ...f, customer_name: e.target.value })} />
            <input aria-label="Kundens telefon" type="tel" className={inputClass} placeholder="Telefon (valgfritt)" value={f.customer_phone} onChange={(e) => setF({ ...f, customer_phone: e.target.value })} />
            {f.delivery_type === "delivery" && (
              <input aria-label="Leveringsadresse" className={inputClass} placeholder="Leveringsadresse" value={f.delivery_address} onChange={(e) => setF({ ...f, delivery_address: e.target.value })} />
            )}
            <div className="flex items-center gap-2 text-sm">
              <label className="flex items-center gap-1.5">
                <input type="radio" checked={f.asap} onChange={() => setF({ ...f, asap: true })} className="accent-[var(--accent)]" /> Så snart som mulig
              </label>
              <label className="flex items-center gap-1.5">
                <input type="radio" checked={!f.asap} onChange={() => setF({ ...f, asap: false })} className="accent-[var(--accent)]" /> Kl.
              </label>
              {!f.asap && <TimeSelect value={f.time} onChange={(time) => setF({ ...f, time })} label="Ønsket tid" className="h-9" />}
            </div>
            <textarea aria-label="Notat til kjøkkenet" rows={2} className={cn(inputClass, "h-auto resize-none py-2")} placeholder="Notat til kjøkkenet, f.eks. allergier" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
          </section>
        </div>
      </div>

      {picking && (
        <OptionPicker
          product={picking}
          groups={groupsFor(picking.id)}
          onClose={() => setPicking(null)}
          onAdd={(ids) => {
            add(picking, ids);
            setPicking(null);
          }}
        />
      )}
    </Sheet>
  );
}

function OptionPicker({
  product,
  groups,
  onClose,
  onAdd,
}: {
  product: MenuProduct;
  groups: Menu["optionGroups"];
  onClose: () => void;
  onAdd: (ids: string[]) => void;
}) {
  const [sel, setSel] = useState<string[]>(() => groups.flatMap((g) => g.options.filter((o) => o.is_default && !o.is_sold_out).map((o) => o.id)));
  const valid = groups.every((g) => {
    const n = g.options.filter((o) => sel.includes(o.id)).length;
    return n >= g.min_select && n <= g.max_select;
  });
  const extra = groups.flatMap((g) => g.options).filter((o) => sel.includes(o.id)).reduce((s, o) => s + o.price_delta_ore, 0);

  const toggle = (g: Menu["optionGroups"][number], id: string) => {
    const inGroup = g.options.map((o) => o.id);
    if (g.max_select === 1) return setSel((s) => [...s.filter((x) => !inGroup.includes(x)), id]);
    setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.filter((x) => inGroup.includes(x)).length < g.max_select ? [...s, id] : s));
  };

  return (
    <Modal open onClose={onClose} title={product.name}>
      <div className="max-h-[60vh] space-y-4 overflow-y-auto">
        {groups.map((g) => (
          <fieldset key={g.id}>
            <legend className="mb-1.5 flex w-full items-center justify-between text-sm font-medium text-ink">
              {g.name}
              <span className="text-[12px] font-normal text-muted">{g.min_select > 0 ? "Påkrevd" : `Valgfritt, opptil ${g.max_select}`}</span>
            </legend>
            <div className="flex flex-wrap gap-2">
              {g.options.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  disabled={o.is_sold_out}
                  onClick={() => toggle(g, o.id)}
                  aria-pressed={sel.includes(o.id)}
                  className={cn(
                    "rounded-xl border px-3 py-2 text-sm",
                    sel.includes(o.id) ? "border-accent bg-ok-bg text-ok-fg" : "border-line text-ink hover:border-accent",
                    o.is_sold_out && "line-through opacity-50",
                  )}
                >
                  {o.name}
                  {o.price_delta_ore > 0 && <span className="ml-1 text-muted tabular">+{formatKr(o.price_delta_ore)}</span>}
                </button>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <Button onClick={onClose}>Avbryt</Button>
        <Button variant="primary" disabled={!valid} onClick={() => onAdd(sel)}>
          Legg til · {formatKr(product.price_ore + extra)}
        </Button>
      </div>
    </Modal>
  );
}
