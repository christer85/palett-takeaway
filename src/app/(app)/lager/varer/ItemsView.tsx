"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Package, Plus, Search, Tags, Upload } from "lucide-react";
import { PageHeader } from "@/components/shell/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { formatKr } from "@/lib/format";
import { formatQty, orderUnitText } from "@/lib/stock";
import type { Catalog, CatalogItem } from "@/lib/data/stock";
import { ImportSheet } from "@/components/stock/ImportSheet";
import { ItemSheet } from "./ItemSheet";
import { CategoriesModal } from "./CategoriesModal";

export function ItemsView({
  crumbs,
  catalog,
  isAdmin,
  isManager,
  openId,
  startNew,
}: {
  crumbs: string[];
  catalog: Catalog;
  isAdmin: boolean;
  isManager: boolean;
  openId: string | null;
  startNew: boolean;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [supplier, setSupplier] = useState("");
  const [status, setStatus] = useState<"aktive" | "inaktive" | "alle">("aktive");
  const [editing, setEditing] = useState<CatalogItem | "new" | null>(() =>
    openId ? (catalog.items.find((i) => i.id === openId) ?? null) : startNew && isAdmin ? "new" : null,
  );
  const [importOpen, setImportOpen] = useState(false);
  const [catsOpen, setCatsOpen] = useState(false);

  const catName = useMemo(() => new Map(catalog.categories.map((c) => [c.id, c.name])), [catalog.categories]);
  const supName = useMemo(() => new Map(catalog.suppliers.map((s) => [s.id, s.name])), [catalog.suppliers]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog.items.filter((i) => {
      if (status === "aktive" && !i.is_active) return false;
      if (status === "inaktive" && i.is_active) return false;
      if (category && (category === "none" ? i.category_id : i.category_id !== category)) return false;
      if (supplier && i.supplier_id !== supplier) return false;
      if (!q) return true;
      return [i.name, i.epd_nr, i.article_no, i.supplier_article_no, i.gtin].some((f) => f?.toLowerCase().includes(q));
    });
  }, [catalog.items, query, category, supplier, status]);

  const close = () => {
    setEditing(null);
    if (openId || startNew) router.replace("/lager/varer", { scroll: false });
  };

  return (
    <>
      <PageHeader
        crumbs={crumbs}
        actions={
          isAdmin && (
            <>
              <Button variant="ghost" onClick={() => setCatsOpen(true)}><Tags className="size-4" /> Kategorier</Button>
              <Button onClick={() => setImportOpen(true)}><Upload className="size-4" /> Importer</Button>
              <Button variant="primary" onClick={() => setEditing("new")}><Plus className="size-4" /> Ny vare</Button>
            </>
          )
        }
      />
      <div className="space-y-4 p-4 sm:p-6 lg:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-56 flex-1 sm:max-w-80">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
            <input className={cn(inputClass, "h-9 pl-9")} placeholder="Søk navn, EPD-nr, art.nr eller strekkode" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <select className={cn(inputClass, "h-9 w-auto")} value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Kategori">
            <option value="">Alle kategorier</option>
            {catalog.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            <option value="none">Uten kategori</option>
          </select>
          <select className={cn(inputClass, "h-9 w-auto")} value={supplier} onChange={(e) => setSupplier(e.target.value)} aria-label="Leverandør">
            <option value="">Alle leverandører</option>
            {catalog.suppliers.filter((s) => s.is_supplier).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <select className={cn(inputClass, "h-9 w-auto")} value={status} onChange={(e) => setStatus(e.target.value as typeof status)} aria-label="Status">
            <option value="aktive">Aktive</option>
            <option value="inaktive">Inaktive</option>
            <option value="alle">Alle</option>
          </select>
          <span className="ml-auto text-[13px] text-muted">{items.length} av {catalog.items.length} varer</span>
        </div>

        {catalog.items.length === 0 ? (
          <Card className="p-0">
            <EmptyState
              icon={Package}
              title="Ingen varer ennå"
              text={isAdmin ? "Legg inn varer én og én, eller importer fra Excel eller CSV." : "En med full tilgang legger inn varene."}
              action={isAdmin ? <Button variant="primary" onClick={() => setImportOpen(true)}><Upload className="size-4" /> Importer varer</Button> : undefined}
            />
          </Card>
        ) : (
          <Card className="overflow-x-auto p-0">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-line text-left text-[12px] text-muted">
                  <th className="px-4 py-2.5 font-medium">Art.nr</th>
                  <th className="px-3 py-2.5 font-medium">EPD-nr</th>
                  <th className="px-3 py-2.5 font-medium">Varenavn</th>
                  <th className="hidden px-3 py-2.5 font-medium md:table-cell">Kategori</th>
                  <th className="hidden px-3 py-2.5 font-medium lg:table-cell">Leverandør</th>
                  <th className="hidden px-3 py-2.5 font-medium sm:table-cell">Bestillingsenhet</th>
                  <th className="px-3 py-2.5 text-right font-medium">Innpris</th>
                  <th className="hidden px-4 py-2.5 text-right font-medium sm:table-cell">Min / ønsket</th>
                </tr>
              </thead>
              <tbody>
                {items.map((i) => (
                  <tr key={i.id} onClick={() => setEditing(i)} className={cn("cursor-pointer border-b border-line last:border-0 hover:bg-card-muted/60", !i.is_active && "opacity-55")}>
                    <td className="px-4 py-2.5 font-mono text-[12px] text-muted">{i.article_no ?? "–"}</td>
                    <td className="px-3 py-2.5 font-mono text-[12px] text-muted">{i.epd_nr ?? "–"}</td>
                    <td className="px-3 py-2.5">
                      <span className="font-medium text-ink">{i.name}</span>
                      {!i.is_active && <Badge tone="off" className="ml-2">Inaktiv</Badge>}
                    </td>
                    <td className="hidden px-3 py-2.5 text-muted md:table-cell">{i.category_id ? catName.get(i.category_id) : "–"}</td>
                    <td className="hidden px-3 py-2.5 text-muted lg:table-cell">{i.supplier_id ? supName.get(i.supplier_id) : "–"}</td>
                    <td className="hidden px-3 py-2.5 text-muted sm:table-cell">{orderUnitText(i)}</td>
                    <td className="px-3 py-2.5 text-right tabular">{i.price_ore !== null ? formatKr(i.price_ore) : "–"}</td>
                    <td className="hidden px-4 py-2.5 text-right text-muted tabular sm:table-cell">
                      {i.min_qty !== null || i.max_qty !== null ? `${formatQty(i.min_qty)} / ${formatQty(i.max_qty)} ${i.base_unit}` : "–"}
                    </td>
                  </tr>
                ))}
                {items.length === 0 && (
                  <tr><td colSpan={8} className="px-4 py-8 text-center text-sm text-muted">Ingen varer passer søket.</td></tr>
                )}
              </tbody>
            </table>
          </Card>
        )}
      </div>

      {editing && (
        <ItemSheet
          key={editing === "new" ? "new" : editing.id}
          item={editing === "new" ? null : editing}
          catalog={catalog}
          isAdmin={isAdmin}
          isManager={isManager}
          onClose={close}
        />
      )}
      {isAdmin && <ImportSheet kind="varer" open={importOpen} onClose={() => setImportOpen(false)} />}
      {isAdmin && <CategoriesModal open={catsOpen} onClose={() => setCatsOpen(false)} categories={catalog.categories} />}
    </>
  );
}
