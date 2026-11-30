"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Mail, Phone, Plus, Search, Truck, Upload } from "lucide-react";
import { PageHeader } from "@/components/shell/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { formatKr } from "@/lib/format";
import { ORDER_METHOD_LABEL, WEEKDAYS_SHORT, deadlineText, nextDeadline, type OrderMethod } from "@/lib/stock";
import type { Catalog, CatalogSupplier } from "@/lib/data/stock";
import { ImportSheet } from "@/components/stock/ImportSheet";
import { SupplierSheet } from "./SupplierSheet";

export function SuppliersView({ crumbs, catalog, isAdmin, openId }: { crumbs: string[]; catalog: Catalog; isAdmin: boolean; openId: string | null }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<"alle" | "leverandor" | "produsent" | "inaktive">("alle");
  const [editing, setEditing] = useState<CatalogSupplier | "new" | null>(() => (openId ? (catalog.suppliers.find((s) => s.id === openId) ?? null) : null));
  const [importOpen, setImportOpen] = useState(false);
  const [now] = useState(() => new Date());

  const itemCount = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of catalog.items) {
      if (!i.is_active) continue;
      if (i.supplier_id) m.set(i.supplier_id, (m.get(i.supplier_id) ?? 0) + 1);
      if (i.producer_id && i.producer_id !== i.supplier_id) m.set(i.producer_id, (m.get(i.producer_id) ?? 0) + 1);
    }
    return m;
  }, [catalog.items]);

  const list = catalog.suppliers.filter((s) => {
    if (kind === "inaktive" ? s.is_active : !s.is_active) return false;
    if (kind === "leverandor" && !s.is_supplier) return false;
    if (kind === "produsent" && !s.is_producer) return false;
    const q = query.trim().toLowerCase();
    return !q || [s.name, s.contact_name, s.email, s.customer_number].some((f) => f?.toLowerCase().includes(q));
  });

  const close = () => {
    setEditing(null);
    if (openId) router.replace("/lager/leverandorer", { scroll: false });
  };

  return (
    <>
      <PageHeader
        crumbs={crumbs}
        actions={
          isAdmin && (
            <>
              <Button onClick={() => setImportOpen(true)}><Upload className="size-4" /> Importer</Button>
              <Button variant="primary" onClick={() => setEditing("new")}><Plus className="size-4" /> Ny leverandør</Button>
            </>
          )
        }
      />
      <div className="space-y-4 p-4 sm:p-6 lg:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-56 flex-1 sm:max-w-80">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
            <input className={cn(inputClass, "h-9 pl-9")} placeholder="Søk navn, kontakt eller kundenummer" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <div className="inline-flex rounded-xl border border-line bg-card p-0.5">
            {([["alle", "Alle"], ["leverandor", "Leverandører"], ["produsent", "Produsenter"], ["inaktive", "Inaktive"]] as const).map(([k, l]) => (
              <button key={k} type="button" onClick={() => setKind(k)} className={cn("h-8 rounded-lg px-3 text-sm font-medium", kind === k ? "bg-ink text-card" : "text-muted hover:text-ink")}>{l}</button>
            ))}
          </div>
        </div>

        {catalog.suppliers.length === 0 ? (
          <Card className="p-0">
            <EmptyState
              icon={Truck}
              title="Ingen leverandører ennå"
              text={isAdmin ? "Legg inn leverandører og produsenter, eller importer fra Excel eller CSV." : "En med full tilgang legger inn leverandørene."}
              action={isAdmin ? <Button variant="primary" onClick={() => setEditing("new")}><Plus className="size-4" /> Ny leverandør</Button> : undefined}
            />
          </Card>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {list.map((s) => {
              const next = s.is_supplier ? nextDeadline(s.slots, now) : null;
              return (
                <button key={s.id} type="button" onClick={() => setEditing(s)} className="text-left">
                  <Card className={cn("h-full p-4 transition-colors hover:border-muted/50", !s.is_active && "opacity-60")}>
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-ink">{s.name}</p>
                      <div className="flex shrink-0 gap-1">
                        {s.is_supplier && <Badge tone="ok" dot={false}>{ORDER_METHOD_LABEL[s.order_method as OrderMethod]}</Badge>}
                        {s.is_producer && <Badge tone="off" dot={false}>Produsent</Badge>}
                      </div>
                    </div>
                    <div className="mt-2 space-y-1 text-[13px] text-muted">
                      {s.contact_name && <p>{s.contact_name}</p>}
                      {s.phone && <p className="flex items-center gap-1.5"><Phone className="size-3.5" />{s.phone}</p>}
                      {(s.order_email || s.email) && <p className="flex items-center gap-1.5 truncate"><Mail className="size-3.5" />{s.order_email || s.email}</p>}
                      {s.portal_url && <p className="flex items-center gap-1.5 truncate"><ExternalLink className="size-3.5" />{s.portal_url.replace(/^https?:\/\//, "")}</p>}
                    </div>
                    {s.is_supplier && (
                      <div className="mt-3 border-t border-line pt-3 text-[13px]">
                        {next ? (
                          <p className="text-ink">Neste frist: <span className="font-medium">{deadlineText(next.deadline, now)}</span></p>
                        ) : (
                          <p className="text-muted">Ingen faste leveringsdager</p>
                        )}
                        {s.slots.length > 0 && <p className="mt-0.5 text-muted">Levering {[...new Set(s.slots.map((x) => WEEKDAYS_SHORT[x.delivery_weekday - 1]))].join(", ")}</p>}
                        <p className="mt-0.5 text-muted">
                          {itemCount.get(s.id) ?? 0} varer{s.min_order_ore ? ` · min. ordre ${formatKr(s.min_order_ore)}` : ""}
                        </p>
                      </div>
                    )}
                  </Card>
                </button>
              );
            })}
            {list.length === 0 && <p className="text-sm text-muted">Ingen passer søket.</p>}
          </div>
        )}
      </div>

      {editing && <SupplierSheet key={editing === "new" ? "new" : editing.id} supplier={editing === "new" ? null : editing} isAdmin={isAdmin} onClose={close} />}
      {isAdmin && <ImportSheet kind="leverandorer" open={importOpen} onClose={() => setImportOpen(false)} />}
    </>
  );
}
