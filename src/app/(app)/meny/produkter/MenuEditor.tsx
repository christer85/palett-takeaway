"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CircleSlash, FolderPlus, Layers, MoreHorizontal, Plus, Search, Upload, UtensilsCrossed, Heading } from "lucide-react";
import type { Menu, MenuProduct } from "@/lib/data/menu";
import { PageHeader } from "@/components/shell/PageHeader";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Card } from "@/components/ui/Card";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { ProductList } from "./ProductList";
import { ProductPanel } from "./ProductPanel";
import { CategoryDialog } from "./CategoryDialog";
import { OptionsPanel } from "./OptionsPanel";
import { SoldOutPanel } from "./SoldOutPanel";
import { ImportDialog } from "./ImportDialog";
import { HeadingDialog } from "./HeadingDialog";

export type Filters = { delivery: "all" | "pickup" | "delivery"; online: "all" | "online" | "offline"; time: "all" | "allday" | "limited" };

function matches(p: MenuProduct, q: string, f: Filters) {
  if (p.kind === "heading") return !q && f.delivery === "all" && f.online === "all" && f.time === "all";
  if (q && !`${p.name} ${p.description ?? ""}`.toLowerCase().includes(q)) return false;
  if (f.delivery === "pickup" && !p.allow_pickup) return false;
  if (f.delivery === "delivery" && !p.allow_delivery) return false;
  if (f.online === "online" && !p.sell_online) return false;
  if (f.online === "offline" && p.sell_online) return false;
  if (f.time === "allday" && p.available_from) return false;
  if (f.time === "limited" && !p.available_from) return false;
  return true;
}

export function MenuEditor({ menu, canEdit, crumbs, initialProductId }: { menu: Menu; canEdit: boolean; crumbs: string[]; initialProductId?: string }) {
  const router = useRouter();
  const initial = initialProductId ? (menu.products.find((p) => p.id === initialProductId) ?? null) : null;
  const [activeId, setActiveId] = useState(initial?.category_id ?? menu.categories[0]?.id ?? null);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<Filters>({ delivery: "all", online: "all", time: "all" });
  const [editing, setEditing] = useState<MenuProduct | "new" | null>(initial);
  const [categoryDialog, setCategoryDialog] = useState<{ id?: string; name: string; is_visible: boolean } | null>(null);
  const [headingDialog, setHeadingDialog] = useState<{ id?: string; name: string } | null>(null);
  const [panel, setPanel] = useState<"options" | "soldout" | "import" | null>(null);

  const q = query.trim().toLowerCase();
  const filtering = !!q || filters.delivery !== "all" || filters.online !== "all" || filters.time !== "all";
  const active = menu.categories.find((c) => c.id === activeId) ?? menu.categories[0] ?? null;

  const visibleByCat = useMemo(() => {
    const m = new Map<string, MenuProduct[]>();
    for (const c of menu.categories) m.set(c.id, menu.products.filter((p) => p.category_id === c.id && matches(p, q, filters)));
    return m;
  }, [menu, q, filters]);

  const list = active ? visibleByCat.get(active.id) ?? [] : [];
  const soldOutCount =
    menu.products.filter((p) => p.kind === "product" && p.is_sold_out).length +
    menu.optionGroups.reduce((n, g) => n + g.options.filter((o) => o.is_sold_out).length, 0);

  const selectClass = cn(inputClass.replace("w-full", "w-auto"), "h-9 pr-8 text-[13px]");

  return (
    <>
      <PageHeader
        crumbs={crumbs}
        actions={
          <>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Søk i menyen"
                aria-label="Søk i menyen"
                className={cn(inputClass, "h-9 w-48 pl-9 text-[13px]")}
              />
            </div>
            <Button onClick={() => setPanel("soldout")}>
              <CircleSlash className="size-4" />
              Valg utsolgt{soldOutCount > 0 && <span className="rounded-full bg-crit-bg px-1.5 text-[11px] text-crit-fg">{soldOutCount}</span>}
            </Button>
            {canEdit && (
              <>
                <Button onClick={() => setPanel("import")}>
                  <Upload className="size-4" />
                  Importer
                </Button>
                <Button onClick={() => setCategoryDialog({ name: "", is_visible: true })}>
                  <FolderPlus className="size-4" />
                  Ny kategori
                </Button>
                <Button variant="primary" onClick={() => setEditing("new")} disabled={!active}>
                  <Plus className="size-4" />
                  Legg til produkt
                </Button>
              </>
            )}
          </>
        }
      />

      <div className="space-y-4 p-4 sm:p-6 lg:p-8">
        {/* Kategorifaner */}
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <div role="tablist" aria-label="Kategorier" className="flex w-max gap-1 rounded-2xl border border-line bg-card p-1">
            {menu.categories.map((c) => {
              const n = (visibleByCat.get(c.id) ?? []).filter((p) => p.kind === "product").length;
              const sel = c.id === active?.id;
              return (
                <button
                  key={c.id}
                  role="tab"
                  aria-selected={sel}
                  onClick={() => setActiveId(c.id)}
                  className={cn(
                    "flex h-9 items-center gap-2 rounded-xl px-3.5 text-sm whitespace-nowrap transition-colors",
                    sel ? "bg-accent text-accent-text" : "text-muted hover:bg-card-muted hover:text-ink",
                    !c.is_visible && !sel && "opacity-60",
                  )}
                >
                  {c.name}
                  <span className={cn("rounded-full px-1.5 text-[11px] tabular", sel ? "bg-white/20" : "bg-card-muted")}>{n}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Filtre og kategorihandlinger */}
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Henting og levering" className={selectClass} value={filters.delivery} onChange={(e) => setFilters({ ...filters, delivery: e.target.value as Filters["delivery"] })}>
            <option value="all">Henting og levering</option>
            <option value="pickup">Kun henting</option>
            <option value="delivery">Kun levering</option>
          </select>
          <select aria-label="Nettmeny" className={selectClass} value={filters.online} onChange={(e) => setFilters({ ...filters, online: e.target.value as Filters["online"] })}>
            <option value="all">Nettmeny og kasse</option>
            <option value="online">I nettmenyen</option>
            <option value="offline">Ikke i nettmenyen</option>
          </select>
          <select aria-label="Tidspunkt" className={selectClass} value={filters.time} onChange={(e) => setFilters({ ...filters, time: e.target.value as Filters["time"] })}>
            <option value="all">Alle tider</option>
            <option value="allday">Hele åpningstiden</option>
            <option value="limited">Tidsbegrenset</option>
          </select>
          {filtering && (
            <button className="text-[13px] font-medium text-accent hover:underline" onClick={() => { setQuery(""); setFilters({ delivery: "all", online: "all", time: "all" }); }}>
              Nullstill
            </button>
          )}

          <div className="ml-auto flex flex-wrap gap-2">
            <Button variant="ghost" onClick={() => setPanel("options")}>
              <Layers className="size-4" />
              Tilvalg og varianter
            </Button>
            {canEdit && active && (
              <>
                <Button variant="ghost" onClick={() => setHeadingDialog({ name: "" })}>
                  <Heading className="size-4" />
                  Legg til mellomoverskrift
                </Button>
                <Button variant="ghost" onClick={() => setCategoryDialog({ id: active.id, name: active.name, is_visible: active.is_visible })} aria-label="Endre kategori">
                  <MoreHorizontal className="size-4" />
                  Kategori
                </Button>
              </>
            )}
          </div>
        </div>

        {!active ? (
          <Card className="p-0">
            <EmptyState icon={UtensilsCrossed} title="Ingen kategorier ennå" text="Lag en kategori, så kan du legge til retter og drikke." />
          </Card>
        ) : list.length === 0 ? (
          <Card className="p-0">
            <EmptyState
              icon={UtensilsCrossed}
              title={filtering ? "Fant ingen produkter" : "Ingen produkter i kategorien"}
              text={filtering ? "Prøv et annet søk eller nullstill filtrene." : "Legg til retter og drikke, så vises de her."}
              action={canEdit && !filtering ? <Button variant="primary" onClick={() => setEditing("new")}><Plus className="size-4" />Legg til produkt</Button> : undefined}
            />
          </Card>
        ) : (
          <ProductList
            key={active.id + list.map((p) => p.id + p.sort_order).join()}
            products={list}
            optionGroups={menu.optionGroups}
            links={menu.productOptionGroups}
            sortable={canEdit && !filtering}
            onOpen={(p) => (p.kind === "heading" ? canEdit && setHeadingDialog({ id: p.id, name: p.name }) : setEditing(p))}
          />
        )}
        {canEdit && filtering && list.length > 1 && <p className="text-[13px] text-muted">Dra-og-slipp er slått av mens du søker eller filtrerer.</p>}
      </div>

      {editing && active && (
        <ProductPanel
          product={editing === "new" ? null : editing}
          defaultCategoryId={active.id}
          menu={menu}
          canEdit={canEdit}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            router.refresh();
          }}
        />
      )}
      {categoryDialog && (
        <CategoryDialog
          value={categoryDialog}
          onClose={() => setCategoryDialog(null)}
          onSaved={(id) => {
            setCategoryDialog(null);
            if (id) setActiveId(id);
            router.refresh();
          }}
        />
      )}
      {headingDialog && active && (
        <HeadingDialog value={headingDialog} categoryId={active.id} onClose={() => setHeadingDialog(null)} onSaved={() => { setHeadingDialog(null); router.refresh(); }} />
      )}
      {panel === "options" && <OptionsPanel menu={menu} canEdit={canEdit} onClose={() => setPanel(null)} />}
      {panel === "soldout" && <SoldOutPanel menu={menu} canEdit={canEdit} onClose={() => setPanel(null)} />}
      {panel === "import" && active && (
        <ImportDialog categories={menu.categories} defaultCategoryId={active.id} onClose={() => setPanel(null)} onDone={() => { setPanel(null); router.refresh(); }} />
      )}
    </>
  );
}
