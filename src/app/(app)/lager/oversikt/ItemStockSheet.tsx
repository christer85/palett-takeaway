"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, MinusCircle, Pencil, PlusCircle, Soup, Undo2 } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { Button, buttonClass } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { ikDateTime } from "@/lib/ik";
import { formatKr } from "@/lib/format";
import { MOVEMENT_LABEL, formatQty, orderUnitText, type MovementType } from "@/lib/stock";
import type { StockRow } from "@/lib/data/stock";
import { MovementModal, type MovementKind } from "@/components/stock/MovementModal";
import { correctMovement, getItemHistory, type HistoryRow } from "../actions";
import { STATUS_BADGE } from "./StockOverviewView";

export function ItemStockSheet({ row, isManager, isAdmin, onClose }: { row: StockRow; isManager: boolean; isAdmin: boolean; onClose: () => void }) {
  const router = useRouter();
  const [history, setHistory] = useState<HistoryRow[] | null>(null);
  const [movement, setMovement] = useState<MovementKind | null>(null);
  const [correcting, setCorrecting] = useState<HistoryRow | null>(null);
  const [reason, setReason] = useState("");
  const [pending, start] = useTransition();

  useEffect(() => {
    let alive = true;
    getItemHistory(row.id).then((h) => alive && setHistory(h));
    return () => {
      alive = false;
    };
  }, [row.id, row.on_hand]);

  const b = STATUS_BADGE[row.status];
  const unitCost = row.price_ore !== null ? row.price_ore / row.order_unit_factor : null;

  return (
    <Sheet
      open
      onClose={onClose}
      title={row.name}
      subtitle={[row.article_no && `Art.nr ${row.article_no}`, row.epd_nr && `EPD ${row.epd_nr}`, row.shelf].filter(Boolean).join(" · ") || undefined}
      width="max-w-xl"
    >
      <div className="space-y-5">
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-2xl bg-card-muted p-3">
            <p className="text-[12px] text-muted">Beholdning</p>
            <p className={cn("text-xl font-semibold tabular", row.on_hand < 0 ? "text-crit-fg" : "text-ink")}>{formatQty(row.on_hand)} <span className="text-sm font-normal text-muted">{row.base_unit}</span></p>
            <Badge tone={b.tone} className="mt-1">{b.label}</Badge>
          </div>
          <div className="rounded-2xl bg-card-muted p-3">
            <p className="text-[12px] text-muted">Min / ønsket</p>
            <p className="text-xl font-semibold text-ink tabular">{formatQty(row.min_qty)} / {formatQty(row.max_qty)}</p>
          </div>
          <div className="rounded-2xl bg-card-muted p-3">
            <p className="text-[12px] text-muted">Bestilt</p>
            <p className="text-xl font-semibold text-ink tabular">{formatQty(row.on_order)}</p>
          </div>
        </div>
        <p className="text-[13px] text-muted">
          Bestilles som {orderUnitText(row)}
          {unitCost !== null && ` · ${formatKr(Math.round(unitCost))} per ${row.base_unit}`}
          {row.on_hand < 0 && " · Negativ beholdning betyr at noe er tatt ut uten at mottaket er registrert. Tell varen for å rette opp."}
        </p>

        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setMovement("svinn")}><MinusCircle className="size-4" /> Svinn</Button>
          <Button onClick={() => setMovement("intern")}><Soup className="size-4" /> Intern bruk</Button>
          <Button onClick={() => setMovement("mottak")}><PlusCircle className="size-4" /> Mottak</Button>
          {(isAdmin || isManager) && (
            <Link href={`/lager/varer?vare=${row.id}`} className={buttonClass("ghost")}><Pencil className="size-4" /> {isAdmin ? "Rediger vare" : "Min/maks"}</Link>
          )}
        </div>

        <div>
          <p className="mb-2 text-sm font-medium text-ink">Bevegelser</p>
          {history === null ? (
            <p className="text-sm text-muted">Laster …</p>
          ) : history.length === 0 ? (
            <p className="text-sm text-muted">Ingen bevegelser ennå.</p>
          ) : (
            <ul className="divide-y divide-line rounded-2xl border border-line">
              {history.map((h) => (
                <li key={h.id} className={cn("flex items-start gap-3 px-3 py-2.5", h.corrected && "opacity-50")}>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-ink">
                      {MOVEMENT_LABEL[h.type as MovementType] ?? h.type}
                      {h.corrects && <span className="text-muted"> (retting)</span>}
                      {h.source && <span className="text-muted"> · {h.source}</span>}
                    </p>
                    <p className="text-[12px] text-muted">{ikDateTime(h.occurred_at)} · {h.by}{h.comment ? ` · ${h.comment}` : ""}</p>
                  </div>
                  <span className={cn("shrink-0 text-sm font-medium tabular", h.qty > 0 ? "text-ok-fg" : "text-crit-fg")}>
                    {h.qty > 0 ? "+" : "−"}{formatQty(Math.abs(h.qty))}
                  </span>
                  {isManager && !h.corrected && !h.corrects && h.type !== "salg" && (
                    <button type="button" onClick={() => { setReason(""); setCorrecting(h); }} className="shrink-0 rounded-lg p-1 text-muted hover:bg-card-muted hover:text-ink" aria-label="Rett bevegelse" title="Rett (motposter)">
                      <Undo2 className="size-4" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {movement && <MovementModal kind={movement} items={[{ ...row }]} item={{ ...row }} onClose={() => setMovement(null)} />}

      <Modal open={!!correcting} onClose={() => setCorrecting(null)} title="Rette bevegelsen?">
        {correcting && (
          <div className="space-y-4">
            <p className="text-sm text-muted">
              Det lages en motpostering på {correcting.qty > 0 ? "−" : "+"}{formatQty(Math.abs(correcting.qty))} {row.base_unit}. Den opprinnelige bevegelsen blir stående i historikken.
            </p>
            <input className={inputClass} placeholder="Hvorfor? (f.eks. «feil vare»)" value={reason} onChange={(e) => setReason(e.target.value)} />
            <div className="flex justify-end gap-2">
              <Button onClick={() => setCorrecting(null)}>Avbryt</Button>
              <Button
                variant="primary"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const r = await correctMovement(correcting.id, reason);
                    toast(r.message ?? "", r.ok ? "ok" : "error");
                    if (r.ok) {
                      setCorrecting(null);
                      router.refresh();
                    }
                  })
                }
              >
                {pending && <Loader2 className="size-4 animate-spin" />} Rett
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </Sheet>
  );
}
