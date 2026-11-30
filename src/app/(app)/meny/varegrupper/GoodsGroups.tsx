"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Tags, Trash2 } from "lucide-react";
import type { Menu, MenuGoodsGroup } from "@/lib/data/menu";
import { formatBp } from "@/lib/format";
import { PageHeader } from "@/components/shell/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Sheet } from "@/components/ui/Sheet";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { deleteGoodsGroup, saveGoodsGroup } from "../actions";

// Vanlige norske mva-satser for servering
const RATES = [0, 1500, 2500];

type Draft = { id?: string; name: string; vat_takeaway_bp: number; vat_eat_in_bp: number; vat_delivery_bp: number; product_ids: string[] };

export function GoodsGroups({ menu, canEdit, crumbs }: { menu: Menu; canEdit: boolean; crumbs: string[] }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
  const products = menu.products.filter((p) => p.kind === "product");
  const without = products.filter((p) => !p.goods_group_id);

  const open = (g?: MenuGoodsGroup) =>
    setDraft(
      g
        ? { ...g, product_ids: products.filter((p) => p.goods_group_id === g.id).map((p) => p.id) }
        : { name: "", vat_takeaway_bp: 1500, vat_eat_in_bp: 2500, vat_delivery_bp: 1500, product_ids: [] },
    );

  return (
    <>
      <PageHeader
        crumbs={crumbs}
        actions={canEdit && <Button variant="primary" onClick={() => open()}><Plus className="size-4" />Ny varegruppe</Button>}
      />
      <div className="space-y-4 p-4 sm:p-6 lg:p-8">
        <p className="max-w-2xl text-sm text-muted">
          Varegruppen bestemmer mva-satsen for produktet når det tas med, spises her eller leveres. Mat og alkoholfri drikke er normalt 15 % for ta med og levering og 25 % når det spises på stedet.
        </p>

        {without.length > 0 && (
          <div className="flex items-center gap-3 rounded-2xl border border-warn-fg/30 bg-warn-bg px-4 py-3 text-sm text-warn-fg">
            <Tags className="size-4 shrink-0" />
            {without.length} {without.length === 1 ? "produkt mangler" : "produkter mangler"} varegruppe: {without.slice(0, 3).map((p) => p.name).join(", ")}
            {without.length > 3 && " …"}
          </div>
        )}

        {menu.goodsGroups.length === 0 ? (
          <Card className="p-0">
            <EmptyState icon={Tags} title="Ingen varegrupper" text="Varegrupper knytter produkter til riktig mva-sats." />
          </Card>
        ) : (
          <Card className="overflow-hidden p-0">
            {/* Tabell på store skjermer, kort på mobil */}
            <table className="hidden w-full text-sm md:table">
              <thead className="border-b border-line bg-card-muted text-left text-[13px] text-muted">
                <tr>
                  <th className="px-5 py-3 font-medium">Varegruppe</th>
                  <th className="px-5 py-3 font-medium">Ta med</th>
                  <th className="px-5 py-3 font-medium">Spis her</th>
                  <th className="px-5 py-3 font-medium">Levering</th>
                  <th className="px-5 py-3 text-right font-medium">Produkter</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {menu.goodsGroups.map((g) => (
                  <tr key={g.id} onClick={() => open(g)} className="cursor-pointer hover:bg-card-muted">
                    <td className="px-5 py-3.5 font-medium text-ink">
                      <button onClick={() => open(g)} className="text-left hover:underline">{g.name}</button>
                    </td>
                    <td className="px-5 py-3.5 tabular">{formatBp(g.vat_takeaway_bp)}</td>
                    <td className="px-5 py-3.5 tabular">{formatBp(g.vat_eat_in_bp)}</td>
                    <td className="px-5 py-3.5 tabular">{formatBp(g.vat_delivery_bp)}</td>
                    <td className="px-5 py-3.5 text-right tabular">{products.filter((p) => p.goods_group_id === g.id).length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="divide-y divide-line md:hidden">
              {menu.goodsGroups.map((g) => (
                <li key={g.id}>
                  <button onClick={() => open(g)} className="w-full px-5 py-4 text-left">
                    <span className="flex justify-between text-sm font-medium text-ink">
                      {g.name}
                      <span className="text-muted">{products.filter((p) => p.goods_group_id === g.id).length} produkter</span>
                    </span>
                    <span className="mt-1.5 flex flex-wrap gap-1.5">
                      <Badge tone="off" dot={false}>Ta med {formatBp(g.vat_takeaway_bp)}</Badge>
                      <Badge tone="off" dot={false}>Spis her {formatBp(g.vat_eat_in_bp)}</Badge>
                      <Badge tone="off" dot={false}>Levering {formatBp(g.vat_delivery_bp)}</Badge>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>

      {draft && (
        <GroupPanel
          draft={draft}
          setDraft={setDraft}
          menu={menu}
          canEdit={canEdit}
          onClose={() => setDraft(null)}
          onSaved={() => {
            setDraft(null);
            router.refresh();
          }}
        />
      )}
    </>
  );
}

function GroupPanel({
  draft,
  setDraft,
  menu,
  canEdit,
  onClose,
  onSaved,
}: {
  draft: Draft;
  setDraft: (d: Draft) => void;
  menu: Menu;
  canEdit: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const dis = !canEdit || pending;
  const byCat = useMemo(
    () => menu.categories.map((c) => ({ c, items: menu.products.filter((p) => p.category_id === c.id && p.kind === "product") })).filter((x) => x.items.length),
    [menu],
  );
  const groupName = (id: string | null) => menu.goodsGroups.find((g) => g.id === id)?.name;

  const rate = (key: "vat_takeaway_bp" | "vat_eat_in_bp" | "vat_delivery_bp", label: string) => (
    <div>
      <label htmlFor={`gg-${key}`} className="mb-1.5 block text-sm font-medium text-ink">{label}</label>
      <select id={`gg-${key}`} className={inputClass} value={draft[key]} onChange={(e) => setDraft({ ...draft, [key]: Number(e.target.value) })} disabled={dis}>
        {[...new Set([...RATES, draft[key]])].sort((a, b) => a - b).map((r) => (
          <option key={r} value={r}>{formatBp(r)}</option>
        ))}
      </select>
    </div>
  );

  return (
    <Sheet
      open
      onClose={onClose}
      title={draft.id ? draft.name : "Ny varegruppe"}
      subtitle={`${draft.product_ids.length} produkter`}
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
                    const res = await deleteGoodsGroup(draft.id!);
                    if (!res.ok) return setError(res.message ?? "Kunne ikke slette.");
                    toast("Varegruppen er slettet.");
                    onSaved();
                  })
                }
              >
                <Trash2 className="size-4" />
                Slett
              </Button>
            )}
            {error && <p role="alert" className="text-sm text-crit-fg">{error}</p>}
            <div className="ml-auto flex gap-2">
              <Button onClick={onClose}>Avbryt</Button>
              <Button
                variant="primary"
                disabled={dis || !draft.name.trim()}
                onClick={() =>
                  start(async () => {
                    const res = await saveGoodsGroup(draft);
                    if (!res.ok) return setError(res.message ?? "Kunne ikke lagre.");
                    toast(res.message ?? "Lagret.");
                    onSaved();
                  })
                }
              >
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
          <label htmlFor="gg-name" className="mb-1.5 block text-sm font-medium text-ink">Navn</label>
          <input id="gg-name" className={inputClass} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} disabled={dis} placeholder="F.eks. Mat" autoFocus={!draft.id} />
        </div>
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-ink">Mva-sats</legend>
          <div className="grid grid-cols-3 gap-3">
            {rate("vat_takeaway_bp", "Ta med")}
            {rate("vat_eat_in_bp", "Spis her")}
            {rate("vat_delivery_bp", "Levering")}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-ink">Produkter i gruppen</legend>
          <div className="space-y-4">
            {byCat.map(({ c, items }) => (
              <div key={c.id}>
                <p className="mb-1 text-xs font-semibold tracking-wider text-muted uppercase">{c.name}</p>
                <ul className="divide-y divide-line rounded-2xl border border-line">
                  {items.map((p) => {
                    const on = draft.product_ids.includes(p.id);
                    const other = !on && p.goods_group_id && p.goods_group_id !== draft.id ? groupName(p.goods_group_id) : null;
                    return (
                      <li key={p.id}>
                        <label className={cn("flex cursor-pointer items-center gap-3 px-4 py-2.5 text-sm", dis && "cursor-default")}>
                          <input
                            type="checkbox"
                            checked={on}
                            disabled={dis}
                            onChange={(e) =>
                              setDraft({ ...draft, product_ids: e.target.checked ? [...draft.product_ids, p.id] : draft.product_ids.filter((x) => x !== p.id) })
                            }
                            className="size-4 accent-[var(--accent)]"
                          />
                          <span className="flex-1 text-ink">{p.name}</span>
                          {other && <span className="text-[12px] text-muted">{other}</span>}
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </fieldset>
      </div>
    </Sheet>
  );
}
