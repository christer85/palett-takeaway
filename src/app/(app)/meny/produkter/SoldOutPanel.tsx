"use client";

import { useOptimistic, useTransition } from "react";
import type { Menu } from "@/lib/data/menu";
import { Sheet } from "@/components/ui/Sheet";
import { Switch } from "@/components/ui/Switch";
import { toast } from "@/components/ui/Toast";
import { setSoldOut } from "../actions";

/** «Valg utsolgt»: rask av/på for produkter og tilvalg som er tomme. */
export function SoldOutPanel({ menu, canEdit, onClose }: { menu: Menu; canEdit: boolean; onClose: () => void }) {
  const [, start] = useTransition();
  const initial = new Map<string, boolean>([
    ...menu.products.map((p) => [p.id, p.is_sold_out] as const),
    ...menu.optionGroups.flatMap((g) => g.options.map((o) => [o.id, o.is_sold_out] as const)),
  ]);
  const [state, setOptimistic] = useOptimistic(initial, (m, [id, v]: [string, boolean]) => new Map(m).set(id, v));

  const toggle = (kind: "product" | "option", id: string, name: string, v: boolean) =>
    start(async () => {
      setOptimistic([id, v]);
      const res = await setSoldOut(kind, id, v);
      if (!res.ok) toast(res.message ?? "Kunne ikke lagre.", "error");
      else toast(v ? `${name} er merket utsolgt.` : `${name} kan bestilles igjen.`);
    });

  const soldOut = [...state.values()].filter(Boolean).length;

  return (
    <Sheet open onClose={onClose} title="Valg utsolgt" subtitle={soldOut === 0 ? "Alt kan bestilles" : `${soldOut} utsolgt`}>
      <div className="space-y-6">
        {menu.categories.map((c) => {
          const prods = menu.products.filter((p) => p.category_id === c.id && p.kind === "product");
          if (!prods.length) return null;
          return (
            <section key={c.id}>
              <h3 className="mb-2 text-xs font-semibold tracking-wider text-muted uppercase">{c.name}</h3>
              <ul className="divide-y divide-line rounded-2xl border border-line">
                {prods.map((p) => (
                  <li key={p.id} className="px-4 py-3">
                    <Switch checked={!!state.get(p.id)} onChange={(v) => toggle("product", p.id, p.name, v)} label={p.name} disabled={!canEdit} />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
        {menu.optionGroups.length > 0 && (
          <section>
            <h3 className="mb-2 text-xs font-semibold tracking-wider text-muted uppercase">Tilvalg</h3>
            <ul className="divide-y divide-line rounded-2xl border border-line">
              {menu.optionGroups.flatMap((g) =>
                g.options.map((o) => (
                  <li key={o.id} className="px-4 py-3">
                    <Switch checked={!!state.get(o.id)} onChange={(v) => toggle("option", o.id, o.name, v)} label={o.name} description={g.name} disabled={!canEdit} />
                  </li>
                )),
              )}
            </ul>
          </section>
        )}
      </div>
    </Sheet>
  );
}
