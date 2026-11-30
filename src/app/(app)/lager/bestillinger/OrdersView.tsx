"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, Lightbulb, Loader2, Plus, ShoppingCart } from "lucide-react";
import { PageHeader } from "@/components/shell/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button, buttonClass } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { formatKr } from "@/lib/format";
import { ikDate } from "@/lib/ik";
import { ORDER_METHOD_LABEL, PO_STATUS, dateNo, deadlineText, nextDeadline, type OrderMethod } from "@/lib/stock";
import type { CatalogSupplier, PurchaseOrderListRow } from "@/lib/data/stock";
import { createPurchaseOrder } from "../actions";

type Tab = "aktive" | "mottatt" | "kansellert" | "alle";

export function OrdersView({
  crumbs,
  orders,
  suppliers,
  itemCount,
  isManager,
  startNew,
  supplierFilter,
}: {
  crumbs: string[];
  orders: PurchaseOrderListRow[];
  suppliers: CatalogSupplier[];
  itemCount: Record<string, number>;
  isManager: boolean;
  startNew: boolean;
  supplierFilter: string | null;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("aktive");
  const [supplier, setSupplier] = useState(supplierFilter ?? "");
  const [open, setOpen] = useState(startNew && isManager);
  const [pending, start] = useTransition();
  const [now] = useState(() => new Date());

  const counts = {
    aktive: orders.filter((o) => ["utkast", "sendt", "delvis_mottatt"].includes(o.status)).length,
    mottatt: orders.filter((o) => o.status === "mottatt").length,
    kansellert: orders.filter((o) => o.status === "kansellert").length,
    alle: orders.length,
  };
  const list = useMemo(
    () =>
      orders.filter((o) => {
        if (supplier && o.supplier_id !== supplier) return false;
        if (tab === "aktive") return ["utkast", "sendt", "delvis_mottatt"].includes(o.status);
        if (tab === "mottatt") return o.status === "mottatt";
        if (tab === "kansellert") return o.status === "kansellert";
        return true;
      }),
    [orders, tab, supplier],
  );

  function create(supplierId: string) {
    const s = suppliers.find((x) => x.id === supplierId);
    const next = s ? nextDeadline(s.slots, now) : null;
    start(async () => {
      const r = await createPurchaseOrder(supplierId, [], next?.deliveryDate ?? null);
      if (!r.ok) return toast(r.message ?? "Kunne ikke opprette.", "error");
      router.push(`/lager/bestillinger/${r.id}`);
    });
  }

  return (
    <>
      <PageHeader
        crumbs={crumbs}
        actions={
          isManager && (
            <>
              <Link href="/lager/forslag" className={buttonClass("secondary")}><Lightbulb className="size-4" /> Bestillingsforslag</Link>
              <Button variant="primary" onClick={() => setOpen(true)}><Plus className="size-4" /> Ny bestilling</Button>
            </>
          )
        }
      />
      <div className="space-y-4 p-4 sm:p-6 lg:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-line bg-card p-0.5">
            {([["aktive", "Aktive"], ["mottatt", "Mottatt"], ["kansellert", "Kansellert"], ["alle", "Alle"]] as const).map(([k, l]) => (
              <button key={k} type="button" onClick={() => setTab(k)} className={cn("h-8 rounded-lg px-3 text-sm font-medium", tab === k ? "bg-ink text-card" : "text-muted hover:text-ink")}>
                {l} <span className="tabular opacity-70">{counts[k]}</span>
              </button>
            ))}
          </div>
          <select className={cn(inputClass, "h-9 w-auto")} value={supplier} onChange={(e) => setSupplier(e.target.value)} aria-label="Leverandør">
            <option value="">Alle leverandører</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>

        {orders.length === 0 ? (
          <Card className="p-0">
            <EmptyState
              icon={ShoppingCart}
              title="Ingen bestillinger ennå"
              text={isManager ? "Lag en bestilling hos en leverandør, eller start fra bestillingsforslaget." : "Ledere lager bestillinger. Når de er sendt, kan du ta imot varene her."}
              action={isManager ? <Button variant="primary" onClick={() => setOpen(true)}><Plus className="size-4" /> Ny bestilling</Button> : undefined}
            />
          </Card>
        ) : (
          <Card className="p-0">
            <ul className="divide-y divide-line">
              {list.map((o) => {
                const s = PO_STATUS[o.status];
                const late = o.expected_date && ["sendt", "delvis_mottatt"].includes(o.status) && o.expected_date < now.toLocaleDateString("sv-SE", { timeZone: "Europe/Oslo" });
                return (
                  <li key={o.id}>
                    <Link href={`/lager/bestillinger/${o.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-card-muted/60">
                      <span className="w-12 shrink-0 font-mono text-[13px] text-muted">#{o.number}</span>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-ink">{o.supplier}</p>
                        <p className="text-[13px] text-muted">
                          {o.line_count} {o.line_count === 1 ? "vare" : "varer"} · {formatKr(o.total_ore)}
                          {o.sent_at ? ` · sendt ${ikDate(o.sent_at)}` : ` · laget ${ikDate(o.created_at)}`}
                          {o.expected_date && <span className={cn(late && "font-medium text-crit-fg")}> · levering {dateNo(o.expected_date)}{late ? " (forsinket)" : ""}</span>}
                        </p>
                      </div>
                      <Badge tone={s.tone}>{s.label}</Badge>
                      <ChevronRight className="size-4 text-muted" />
                    </Link>
                  </li>
                );
              })}
              {list.length === 0 && <li className="px-4 py-8 text-center text-sm text-muted">Ingen bestillinger her.</li>}
            </ul>
          </Card>
        )}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Ny bestilling – velg leverandør">
        {suppliers.length === 0 ? (
          <p className="text-sm text-muted">Ingen aktive leverandører. Legg dem inn under Lager → Leverandører.</p>
        ) : (
          <ul className="max-h-[60vh] divide-y divide-line overflow-y-auto rounded-xl border border-line">
            {suppliers.map((s) => {
              const next = nextDeadline(s.slots, now);
              return (
                <li key={s.id}>
                  <button type="button" disabled={pending} onClick={() => create(s.id)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-card-muted disabled:opacity-50">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-ink">{s.name}</p>
                      <p className="text-[12px] text-muted">
                        {ORDER_METHOD_LABEL[s.order_method as OrderMethod]} · {itemCount[s.id] ?? 0} varer{next ? ` · frist ${deadlineText(next.deadline, now)}` : ""}
                      </p>
                    </div>
                    {pending ? <Loader2 className="size-4 animate-spin text-muted" /> : <ChevronRight className="size-4 text-muted" />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Modal>
    </>
  );
}
