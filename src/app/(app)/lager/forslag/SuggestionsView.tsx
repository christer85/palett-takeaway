"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Clock, Lightbulb, Loader2, ShoppingCart } from "lucide-react";
import { PageHeader } from "@/components/shell/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { formatKr } from "@/lib/format";
import { ORDER_METHOD_LABEL, dateNo, deadlineText, formatQty, nextDeadline, numToInput, parseNum, type OrderMethod } from "@/lib/stock";
import type { SuggestionMethod, SuggestionRow, Suggestions } from "@/lib/data/stock";
import { createOrdersFromSuggestion } from "../actions";

type Group = {
  supplierId: string | null;
  name: string;
  method: OrderMethod | null;
  minOrder: number | null;
  deadline: ReturnType<typeof nextDeadline>;
  draft: { id: string; number: number } | null;
  rows: SuggestionRow[];
};

export function SuggestionsView({ crumbs, data, method }: { crumbs: string[]; data: Suggestions; method: SuggestionMethod }) {
  const router = useRouter();
  const [now] = useState(() => new Date());
  const [qty, setQty] = useState<Record<string, string>>(() => Object.fromEntries(data.rows.map((r) => [r.item_id, numToInput(r.suggested_units)])));
  const [on, setOn] = useState<Record<string, boolean>>(() => Object.fromEntries(data.rows.map((r) => [r.item_id, !!r.supplier_id])));
  const [pending, start] = useTransition();
  const [busyGroup, setBusyGroup] = useState<string | null>(null);

  const groups: Group[] = useMemo(() => {
    const sups = new Map(data.suppliers.map((s) => [s.id, s]));
    const map = new Map<string, Group>();
    for (const r of data.rows) {
      const key = r.supplier_id ?? "none";
      if (!map.has(key)) {
        const s = r.supplier_id ? sups.get(r.supplier_id) : undefined;
        const d = r.supplier_id ? data.drafts.find((x) => x.supplier_id === r.supplier_id) : undefined;
        map.set(key, {
          supplierId: r.supplier_id,
          name: s?.name ?? "Uten leverandør",
          method: (s?.order_method as OrderMethod) ?? null,
          minOrder: s?.min_order_ore ?? null,
          deadline: s ? nextDeadline(s.slots, now) : null,
          draft: d ? { id: d.id, number: d.number } : null,
          rows: [],
        });
      }
      map.get(key)!.rows.push(r);
    }
    // Nærmeste frist først, «uten leverandør» sist
    return [...map.values()].sort((a, b) => {
      if (!a.supplierId) return 1;
      if (!b.supplierId) return -1;
      const da = a.deadline?.deadline.getTime() ?? Infinity;
      const db = b.deadline?.deadline.getTime() ?? Infinity;
      return da - db || a.name.localeCompare(b.name, "nb");
    });
  }, [data, now]);

  const unitsOf = (r: SuggestionRow) => (on[r.item_id] ? (parseNum(qty[r.item_id]) ?? 0) : 0);
  const groupTotal = (g: Group) => g.rows.reduce((s, r) => s + Math.round(unitsOf(r) * (r.price_ore ?? 0)), 0);
  const orderable = groups.filter((g) => g.supplierId && g.rows.some((r) => unitsOf(r) > 0));

  function create(gs: Group[], key: string) {
    setBusyGroup(key);
    start(async () => {
      const r = await createOrdersFromSuggestion(
        gs.map((g) => ({
          supplier_id: g.supplierId!,
          expected_date: g.deadline?.deliveryDate ?? null,
          lines: g.rows.filter((x) => unitsOf(x) > 0).map((x) => ({ item_id: x.item_id, qty: unitsOf(x) })),
        })),
      );
      setBusyGroup(null);
      toast(r.message ?? "", r.ok ? "ok" : "error");
      if (r.ok && r.created?.length === 1) router.push(`/lager/bestillinger/${r.created[0].id}`);
      else if (r.ok) router.push("/lager/bestillinger");
    });
  }

  return (
    <>
      <PageHeader
        crumbs={crumbs}
        actions={
          orderable.length > 1 && (
            <Button variant="primary" disabled={pending} onClick={() => create(orderable, "all")}>
              {busyGroup === "all" ? <Loader2 className="size-4 animate-spin" /> : <ShoppingCart className="size-4" />} Lag alle {orderable.length} bestillinger
            </Button>
          )
        }
      />
      <div className="mx-auto w-full max-w-5xl space-y-4 p-4 sm:p-6 lg:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-line bg-card p-0.5">
            {([["minmax", "Min/maks"], ["forbruk", "Snittforbruk 4 uker"]] as const).map(([k, l]) => (
              <button
                key={k}
                type="button"
                onClick={() => router.replace(k === "minmax" ? "/lager/forslag" : "/lager/forslag?metode=forbruk", { scroll: false })}
                className={cn("h-8 rounded-lg px-3 text-sm font-medium", method === k ? "bg-ink text-card" : "text-muted hover:text-ink")}
              >
                {l}
              </button>
            ))}
          </div>
          <p className="text-[13px] text-muted">
            {method === "minmax"
              ? "Foreslår varer der beholdning + bestilt er under minimum, og fyller opp til ønsket beholdning."
              : "Bruker forbruk (salg, intern bruk og svinn) siste 4 uker × leveringstid + 7 dager. Blir treffsikkert når salg trekker fra lageret."}
          </p>
        </div>

        {data.rows.length === 0 ? (
          <Card className="p-0">
            <EmptyState
              icon={CheckCircle2}
              title="Ingenting må bestilles nå"
              text={method === "minmax" ? "Alle varer med minimum har nok på lager eller i bestilling. Varer uten minimum er ikke med." : "Ingen varer har forbruk som krever bestilling."}
            />
          </Card>
        ) : (
          groups.map((g) => {
            const key = g.supplierId ?? "none";
            const total = groupTotal(g);
            const lines = g.rows.filter((r) => unitsOf(r) > 0).length;
            const below = g.minOrder ? total < g.minOrder : false;
            return (
              <Card key={key} className="p-0">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-3">
                  <div>
                    <p className="font-semibold text-ink">{g.name}</p>
                    <p className="text-[13px] text-muted">
                      {g.method && ORDER_METHOD_LABEL[g.method]}
                      {g.deadline && (
                        <>
                          {" · "}
                          <span className={cn(g.deadline.deadline.getTime() - now.getTime() < 24 * 3600 * 1000 && "font-medium text-warn-fg")}>
                            <Clock className="mr-1 inline size-3.5" />frist {deadlineText(g.deadline.deadline, now)}
                          </span>
                          {` → levering ${dateNo(g.deadline.deliveryDate)}`}
                        </>
                      )}
                      {g.supplierId && !g.deadline && " · ingen faste leveringsdager"}
                    </p>
                    {g.draft && (
                      <p className="mt-1 text-[13px] text-warn-fg">
                        Du har allerede et utkast hos denne leverandøren:{" "}
                        <Link href={`/lager/bestillinger/${g.draft.id}`} className="underline">#{g.draft.number}</Link>
                      </p>
                    )}
                  </div>
                  {g.supplierId ? (
                    <div className="text-right">
                      <p className="text-sm font-semibold text-ink tabular">{formatKr(total)}</p>
                      {below && <p className="text-[12px] text-warn-fg">Under min. ordre {formatKr(g.minOrder!)}</p>}
                      <Button className="mt-2" variant={orderable.length === 1 ? "primary" : "secondary"} disabled={pending || lines === 0} onClick={() => create([g], key)}>
                        {busyGroup === key ? <Loader2 className="size-4 animate-spin" /> : <ShoppingCart className="size-4" />} Lag bestilling ({lines})
                      </Button>
                    </div>
                  ) : (
                    <Badge tone="warn">Velg leverandør på varene</Badge>
                  )}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-[13px]">
                    <thead>
                      <tr className="border-b border-line text-left text-[12px] text-muted">
                        <th className="w-10 px-4 py-2" />
                        <th className="px-2 py-2 font-medium">Vare</th>
                        <th className="px-3 py-2 text-right font-medium">Lager</th>
                        <th className="hidden px-3 py-2 text-right font-medium sm:table-cell">Bestilt</th>
                        <th className="hidden px-3 py-2 text-right font-medium md:table-cell">{method === "minmax" ? "Min / ønsket" : "Forbruk/dag"}</th>
                        <th className="px-3 py-2 text-right font-medium">Bestill</th>
                        <th className="hidden px-4 py-2 text-right font-medium sm:table-cell">Sum</th>
                      </tr>
                    </thead>
                    <tbody>
                      {g.rows.map((r) => {
                        const units = unitsOf(r);
                        const after = r.on_hand + r.on_order + units * r.order_unit_factor;
                        const invalid = on[r.item_id] && (qty[r.item_id] ?? "").trim() !== "" && parseNum(qty[r.item_id]) === null;
                        return (
                          <tr key={r.item_id} className={cn("border-b border-line last:border-0", !on[r.item_id] && "opacity-50")}>
                            <td className="px-4 py-2">
                              <input type="checkbox" className="size-4 accent-[var(--accent)]" checked={!!on[r.item_id]} disabled={!g.supplierId} onChange={(e) => setOn({ ...on, [r.item_id]: e.target.checked })} aria-label={`Ta med ${r.name}`} />
                            </td>
                            <td className="px-2 py-2">
                              <span className="font-medium text-ink">{r.name}</span>
                              <span className="block text-[11px] text-muted">{[r.supplier_article_no, `etter bestilling ${formatQty(after)} ${r.base_unit}`].filter(Boolean).join(" · ")}</span>
                            </td>
                            <td className={cn("px-3 py-2 text-right tabular", r.on_hand <= 0 ? "font-medium text-crit-fg" : "text-ink")}>{formatQty(r.on_hand)} {r.base_unit}</td>
                            <td className="hidden px-3 py-2 text-right text-muted tabular sm:table-cell">{r.on_order > 0 ? formatQty(r.on_order) : "–"}</td>
                            <td className="hidden px-3 py-2 text-right text-muted tabular md:table-cell">
                              {method === "minmax" ? `${formatQty(r.min_qty)} / ${formatQty(r.max_qty ?? r.min_qty)}` : formatQty(r.avg_daily_use)}
                            </td>
                            <td className="px-3 py-2">
                              <div className="ml-auto flex w-36 items-center gap-1.5">
                                <input
                                  inputMode="decimal"
                                  className={cn(inputClass, "h-9 w-16 text-right tabular", invalid && "border-crit-fg")}
                                  value={qty[r.item_id] ?? ""}
                                  onChange={(e) => setQty({ ...qty, [r.item_id]: e.target.value })}
                                  disabled={!on[r.item_id]}
                                  aria-label={`Antall ${r.name}`}
                                />
                                <span className="truncate text-[12px] text-muted">{r.order_unit_name}</span>
                              </div>
                            </td>
                            <td className="hidden px-4 py-2 text-right tabular sm:table-cell">{r.price_ore !== null ? formatKr(Math.round(units * r.price_ore)) : "–"}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
            );
          })
        )}

        {data.itemsWithoutSupplier > 0 && (
          <p className="flex items-center gap-2 text-[13px] text-warn-fg">
            <AlertTriangle className="size-4" /> {data.itemsWithoutSupplier} varer mangler leverandør og kan ikke bestilles herfra. Legg inn leverandør under Lager → Varer.
          </p>
        )}
        <p className="flex items-center gap-2 text-[12px] text-muted">
          <Lightbulb className="size-3.5" /> Forslagene lages som utkast. Du kan se over, endre og sende dem fra Bestillinger.
        </p>
      </div>
    </>
  );
}
