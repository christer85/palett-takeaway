"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Boxes, ListChecks, MinusCircle, PackageX, PlusCircle, Search, Soup, Wallet } from "lucide-react";
import { PageHeader } from "@/components/shell/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button, buttonClass } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { formatKr } from "@/lib/format";
import { formatQty } from "@/lib/stock";
import type { StockOverview, StockRow } from "@/lib/data/stock";
import { MovementModal, type MovementKind } from "@/components/stock/MovementModal";
import { ItemStockSheet } from "./ItemStockSheet";

type StatusFilter = "alle" | "under" | "tom" | "ok" | "bestilt";

export const STATUS_BADGE: Record<StockRow["status"], { tone: "crit" | "warn" | "ok" | "off"; label: string }> = {
  tom: { tone: "crit", label: "Tom" },
  under: { tone: "warn", label: "Under minimum" },
  ok: { tone: "ok", label: "OK" },
  uten_min: { tone: "off", label: "Uten minimum" },
};

export function StockOverviewView({
  crumbs,
  data,
  isAdmin,
  isManager,
  initialStatus,
  openId,
}: {
  crumbs: string[];
  data: StockOverview;
  isAdmin: boolean;
  isManager: boolean;
  initialStatus: StatusFilter;
  openId: string | null;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [supplier, setSupplier] = useState("");
  const [status, setStatus] = useState<StatusFilter>(initialStatus);
  const [selectedId, setSelectedId] = useState<string | null>(openId);
  const [movement, setMovement] = useState<MovementKind | null>(null);

  const catName = useMemo(() => new Map(data.categories.map((c) => [c.id, c.name])), [data.categories]);
  const activeRows = data.rows.filter((r) => r.is_active);
  const under = activeRows.filter((r) => r.status === "under" || r.status === "tom");
  const value = activeRows.reduce((sum, r) => sum + (r.on_hand > 0 && r.price_ore !== null ? (r.on_hand / r.order_unit_factor) * r.price_ore : 0), 0);
  const ordered = activeRows.filter((r) => r.on_order > 0).length;

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.rows
      .filter((r) => {
        if (category && r.category_id !== category) return false;
        if (supplier && r.supplier_id !== supplier) return false;
        if (status === "under" && r.status !== "under" && r.status !== "tom") return false;
        if (status === "tom" && r.status !== "tom") return false;
        if (status === "ok" && r.status !== "ok") return false;
        if (status === "bestilt" && r.on_order <= 0) return false;
        return !q || [r.name, r.epd_nr, r.article_no, r.supplier_article_no, r.gtin, r.shelf].some((f) => f?.toLowerCase().includes(q));
      })
      .sort((a, b) => {
        const rank = { tom: 0, under: 1, ok: 2, uten_min: 3 };
        return rank[a.status] - rank[b.status] || a.name.localeCompare(b.name, "nb");
      });
  }, [data.rows, query, category, supplier, status]);

  const selected = selectedId ? (data.rows.find((r) => r.id === selectedId) ?? null) : null;
  const movementItems = activeRows.map((r) => ({ ...r, on_hand: r.on_hand }));

  return (
    <>
      <PageHeader
        crumbs={crumbs}
        actions={
          data.items.length > 0 && (
            <>
              <Button onClick={() => setMovement("svinn")}><MinusCircle className="size-4" /> Svinn</Button>
              <Button onClick={() => setMovement("intern")}><Soup className="size-4" /> Intern bruk</Button>
              <Button onClick={() => setMovement("mottak")}><PlusCircle className="size-4" /> Mottak</Button>
              <Link href="/lager/telling" className={buttonClass("primary")}><ListChecks className="size-4" /> Varetelling</Link>
            </>
          )
        }
      />
      <div className="space-y-4 p-4 sm:p-6 lg:p-8">
        {data.items.length === 0 ? (
          <Card className="p-0">
            <EmptyState
              icon={Boxes}
              title="Ingen varer på lager ennå"
              text={isAdmin ? "Legg inn eller importer varer først. Beholdningen bygges opp fra varemottak og telling." : "En med full tilgang må legge inn varene først."}
              action={isAdmin ? <Link href="/lager/varer" className={buttonClass("primary")}>Til varer</Link> : undefined}
            />
          </Card>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <button type="button" onClick={() => setStatus(status === "under" ? "alle" : "under")} className="text-left">
                <Card className={cn("p-4 transition-colors", status === "under" && "border-warn-fg/50")}>
                  <p className="flex items-center gap-2 text-[13px] text-muted"><AlertTriangle className="size-4 text-warn-fg" /> Under minimum</p>
                  <p className="mt-1 text-2xl font-semibold text-ink tabular">{under.length}</p>
                  <p className="text-[12px] text-muted">{under.filter((r) => r.status === "tom").length} er tomme</p>
                </Card>
              </button>
              <button type="button" onClick={() => setStatus(status === "bestilt" ? "alle" : "bestilt")} className="text-left">
                <Card className={cn("p-4 transition-colors", status === "bestilt" && "border-accent/50")}>
                  <p className="flex items-center gap-2 text-[13px] text-muted"><PackageX className="size-4" /> Bestilt, ikke mottatt</p>
                  <p className="mt-1 text-2xl font-semibold text-ink tabular">{ordered}</p>
                  <p className="text-[12px] text-muted">varer på vei</p>
                </Card>
              </button>
              <Card className="p-4">
                <p className="flex items-center gap-2 text-[13px] text-muted"><Wallet className="size-4" /> Lagerverdi</p>
                <p className="mt-1 text-2xl font-semibold text-ink tabular">{formatKr(Math.round(value))}</p>
                <p className="text-[12px] text-muted">eks. mva, med dagens innpris</p>
              </Card>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-56 flex-1 sm:max-w-80">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
                <input className={cn(inputClass, "h-9 pl-9")} placeholder="Søk navn, art.nr, EPD eller plassering" value={query} onChange={(e) => setQuery(e.target.value)} />
              </div>
              <select className={cn(inputClass, "h-9 w-auto")} value={status} onChange={(e) => setStatus(e.target.value as StatusFilter)} aria-label="Status">
                <option value="alle">Alle</option>
                <option value="under">Under minimum</option>
                <option value="tom">Tomme</option>
                <option value="ok">OK</option>
                <option value="bestilt">Bestilt</option>
              </select>
              <select className={cn(inputClass, "h-9 w-auto")} value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Kategori">
                <option value="">Alle kategorier</option>
                {data.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <select className={cn(inputClass, "h-9 w-auto")} value={supplier} onChange={(e) => setSupplier(e.target.value)} aria-label="Leverandør">
                <option value="">Alle leverandører</option>
                {data.suppliers.filter((s) => s.is_supplier).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>

            <Card className="overflow-x-auto p-0">
              <table className="w-full text-[13px]">
                <thead>
                  <tr className="border-b border-line text-left text-[12px] text-muted">
                    <th className="px-4 py-2.5 font-medium">Vare</th>
                    <th className="hidden px-3 py-2.5 font-medium md:table-cell">Kategori</th>
                    <th className="hidden px-3 py-2.5 font-medium lg:table-cell">Plassering</th>
                    <th className="px-3 py-2.5 text-right font-medium">Beholdning</th>
                    <th className="hidden px-3 py-2.5 text-right font-medium sm:table-cell">Min</th>
                    <th className="hidden px-3 py-2.5 text-right font-medium sm:table-cell">Ønsket</th>
                    <th className="hidden px-3 py-2.5 text-right font-medium md:table-cell">Bestilt</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => {
                    const b = STATUS_BADGE[r.status];
                    return (
                      <tr
                        key={r.id}
                        onClick={() => setSelectedId(r.id)}
                        className={cn(
                          "cursor-pointer border-b border-line last:border-0 hover:bg-card-muted/60",
                          r.status === "tom" && "bg-crit-bg/40",
                          r.status === "under" && "bg-warn-bg/40",
                          !r.is_active && "opacity-55",
                        )}
                      >
                        <td className="px-4 py-2.5">
                          <span className="font-medium text-ink">{r.name}</span>
                          {r.article_no && <span className="ml-2 font-mono text-[11px] text-muted">{r.article_no}</span>}
                        </td>
                        <td className="hidden px-3 py-2.5 text-muted md:table-cell">{r.category_id ? catName.get(r.category_id) : "–"}</td>
                        <td className="hidden px-3 py-2.5 text-muted lg:table-cell">{r.shelf ?? "–"}</td>
                        <td className={cn("px-3 py-2.5 text-right font-medium tabular", r.on_hand < 0 ? "text-crit-fg" : "text-ink")}>
                          {formatQty(r.on_hand)} <span className="font-normal text-muted">{r.base_unit}</span>
                        </td>
                        <td className="hidden px-3 py-2.5 text-right text-muted tabular sm:table-cell">{formatQty(r.min_qty)}</td>
                        <td className="hidden px-3 py-2.5 text-right text-muted tabular sm:table-cell">{formatQty(r.max_qty)}</td>
                        <td className="hidden px-3 py-2.5 text-right tabular md:table-cell">{r.on_order > 0 ? formatQty(r.on_order) : <span className="text-muted">–</span>}</td>
                        <td className="px-4 py-2.5"><Badge tone={b.tone}>{b.label}</Badge></td>
                      </tr>
                    );
                  })}
                  {rows.length === 0 && (
                    <tr><td colSpan={8} className="px-4 py-8 text-center text-sm text-muted">Ingen varer passer filteret.</td></tr>
                  )}
                </tbody>
              </table>
            </Card>
            <p className="text-[12px] text-muted">Beholdningen regnes ut fra alle lagerbevegelser (mottak, telling, svinn, intern bruk) og oppdateres automatisk.</p>
          </>
        )}
      </div>

      {selected && (
        <ItemStockSheet
          key={selected.id}
          row={selected}
          isManager={isManager}
          isAdmin={isAdmin}
          onClose={() => {
            setSelectedId(null);
            if (openId) router.replace("/lager/oversikt", { scroll: false });
          }}
        />
      )}
      {movement && <MovementModal kind={movement} items={movementItems} onClose={() => setMovement(null)} />}
    </>
  );
}
