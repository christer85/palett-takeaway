"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ExternalLink, Loader2, MapPin, Phone, StickyNote } from "lucide-react";
import { CHANNEL_LABEL, DELIVERY_LABEL, STATUS, formatOrderNumber, nextStep } from "@/lib/orders";
import { formatBp, formatKr, formatOrderTime, formatPhone } from "@/lib/format";
import { Sheet } from "@/components/ui/Sheet";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Skeleton } from "@/components/ui/Skeleton";
import { toast } from "@/components/ui/Toast";
import { cancelOrder, getOrderDetail, setFollowUp, setOrderStatus, type OrderDetail } from "../actions";

const EVENT_TEXT: Record<string, string> = { new: "Mottatt", in_progress: "Startet på kjøkkenet", ready: "Klar", completed: "Fullført", cancelled: "Kansellert" };

export function OrderSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const router = useRouter();
  const [order, setOrder] = useState<OrderDetail | null | undefined>(undefined);
  const [pending, start] = useTransition();
  const [confirmCancel, setConfirmCancel] = useState(false);

  const load = useCallback(() => getOrderDetail(id).then(setOrder), [id]);
  useEffect(() => {
    load();
  }, [load]);

  const run = (fn: () => Promise<{ ok: boolean; message?: string }>) =>
    start(async () => {
      const res = await fn();
      toast(res.message ?? (res.ok ? "Lagret." : "Noe gikk galt."), res.ok ? "ok" : "error");
      await load();
      router.refresh();
    });

  const step = order ? nextStep(order.status, order.delivery_type) : null;
  const active = order && ["new", "in_progress", "ready"].includes(order.status);

  return (
    <Sheet
      open
      onClose={onClose}
      title={order ? `Ordre ${formatOrderNumber(order.order_number)}` : "Ordre"}
      subtitle={
        order && (
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone={STATUS[order.status].tone}>{STATUS[order.status].label}</Badge>
            {CHANNEL_LABEL[order.channel]} · {DELIVERY_LABEL[order.delivery_type]} · {formatOrderTime(order.created_at)}
          </span>
        )
      }
      footer={
        order && (
          <>
            {active && (
              <Button variant="ghost" className="text-crit-fg" onClick={() => setConfirmCancel(true)} disabled={pending}>
                Kanseller
              </Button>
            )}
            <Button onClick={() => run(() => setFollowUp(order.id, !order.needs_follow_up))} disabled={pending}>
              <AlertTriangle className="size-4" />
              {order.needs_follow_up ? "Oppfølging fullført" : "Trenger oppfølging"}
            </Button>
            {step && (
              <Button variant="primary" className="ml-auto" onClick={() => run(() => setOrderStatus(order.id, order.status, step.to))} disabled={pending}>
                {pending && <Loader2 className="size-4 animate-spin" />}
                {step.label}
              </Button>
            )}
          </>
        )
      }
    >
      {order === undefined ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-8 w-full" />
          ))}
        </div>
      ) : order === null ? (
        <p className="text-sm text-muted">Fant ikke ordren.</p>
      ) : (
        <div className="space-y-6">
          {order.needs_follow_up && (
            <div className="flex items-start gap-2 rounded-2xl bg-warn-bg px-4 py-3 text-sm text-warn-fg">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              {order.status === "cancelled" ? "Kansellert – sjekk at gjesten har fått pengene tilbake." : order.payment_status === "unpaid" ? "Ikke betalt – følg opp fakturaen." : "Merket for oppfølging."}
            </div>
          )}

          {/* Kunde */}
          {(order.customer_name || order.customer_phone || order.delivery_address || order.note) && (
            <section className="space-y-1.5 text-sm">
              {order.customer_name && <p className="font-medium text-ink">{order.customer_name}</p>}
              {order.customer_phone && (
                <a href={`tel:+${order.customer_phone}`} className="flex items-center gap-2 text-accent hover:underline">
                  <Phone className="size-4" /> {formatPhone(order.customer_phone)}
                </a>
              )}
              {order.delivery_address && (
                <p className="flex items-center gap-2 text-ink">
                  <MapPin className="size-4 text-muted" /> {order.delivery_address}
                </p>
              )}
              {order.note && (
                <p className="flex items-start gap-2 rounded-xl bg-card-muted p-3 text-ink">
                  <StickyNote className="mt-0.5 size-4 shrink-0 text-muted" /> {order.note}
                </p>
              )}
            </section>
          )}

          {/* Linjer */}
          <section>
            <h3 className="mb-2 text-xs font-semibold tracking-wider text-muted uppercase">Bestilling</h3>
            <ul className="divide-y divide-line rounded-2xl border border-line">
              {order.order_items.map((i) => {
                const opts = (Array.isArray(i.options) ? i.options : []) as { name: string; price_delta_ore: number }[];
                return (
                  <li key={i.id} className="flex gap-3 px-4 py-3 text-sm">
                    <span className="w-6 font-semibold text-ink tabular">{i.quantity}×</span>
                    <span className="flex-1">
                      <span className="block text-ink">{i.name}</span>
                      {opts.length > 0 && <span className="block text-[12px] text-muted">{opts.map((o) => o.name).join(", ")}</span>}
                    </span>
                    <span className="text-ink tabular">{formatKr(i.total_ore)}</span>
                  </li>
                );
              })}
            </ul>
            <dl className="mt-3 space-y-1 px-1 text-sm">
              <Row label="Delsum" value={formatKr(order.subtotal_ore)} />
              {order.discount_ore > 0 && <Row label="Rabatt" value={`−${formatKr(order.discount_ore)}`} />}
              {order.delivery_fee_ore > 0 && <Row label="Levering" value={formatKr(order.delivery_fee_ore)} />}
              <Row label="Herav mva." value={formatKr(order.vat_ore)} muted />
              <Row label="Totalt" value={formatKr(order.total_ore)} strong />
              {order.tip_ore > 0 && <Row label="Tips" value={formatKr(order.tip_ore)} muted />}
              <Row
                label="Betaling"
                value={`${order.payment_status === "paid" ? "Betalt" : order.payment_status === "refunded" ? "Refundert" : "Ikke betalt"}${order.payment_method ? ` · ${{ card: "Kort", vipps: "Vipps", cash: "Kontant", invoice: "Faktura", platform: CHANNEL_LABEL[order.channel] }[order.payment_method] ?? order.payment_method}` : ""}`}
                muted
              />
            </dl>
            {order.order_items.length > 0 && (
              <p className="mt-2 px-1 text-[12px] text-muted">Mva-sats: {[...new Set(order.order_items.map((i) => formatBp(i.vat_rate_bp)))].join(", ")}</p>
            )}
          </section>

          {/* Levering */}
          {(order.driver_name || order.tracking_url) && (
            <section className="text-sm">
              <h3 className="mb-2 text-xs font-semibold tracking-wider text-muted uppercase">Levering</h3>
              <p className="text-ink">
                {order.driver_name}
                {order.driver_pickup_at && <span className="text-muted"> · hentet {formatOrderTime(order.driver_pickup_at)}</span>}
              </p>
              {order.tracking_url && (
                <a href={order.tracking_url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-accent hover:underline">
                  Åpne sporing <ExternalLink className="size-3.5" />
                </a>
              )}
            </section>
          )}

          {/* Tidslinje */}
          <section>
            <h3 className="mb-2 text-xs font-semibold tracking-wider text-muted uppercase">Historikk</h3>
            <ol className="space-y-2 border-l border-line pl-4 text-sm">
              {timeline(order).map((e, i) => (
                <li key={i} className="relative">
                  <span className="absolute top-1.5 -left-[21px] size-2.5 rounded-full border-2 border-card bg-accent" />
                  <span className="text-ink">{e.text}</span> <span className="text-muted tabular">{formatOrderTime(e.at)}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>
      )}

      <Modal open={confirmCancel} onClose={() => setConfirmCancel(false)} title="Kansellere ordren?">
        <p className="text-sm text-muted">Ordren fjernes fra kjøkkenet og merkes for oppfølging, så du husker å refundere gjesten.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={() => setConfirmCancel(false)}>Avbryt</Button>
          <Button
            variant="primary"
            className="bg-crit-fg hover:bg-crit-fg/90"
            onClick={() => {
              setConfirmCancel(false);
              run(() => cancelOrder(order!.id));
            }}
          >
            Kanseller ordren
          </Button>
        </div>
      </Modal>
    </Sheet>
  );
}

function Row({ label, value, strong, muted }: { label: string; value: string; strong?: boolean; muted?: boolean }) {
  return (
    <div className={`flex justify-between ${strong ? "pt-1 text-base font-semibold text-ink" : muted ? "text-muted" : "text-ink"}`}>
      <dt>{label}</dt>
      <dd className="tabular">{value}</dd>
    </div>
  );
}

/** Hendelser fra loggen; faller tilbake til tidsstemplene på ordren for eldre data. */
function timeline(o: OrderDetail) {
  const fromEvents = o.order_events
    .filter((e) => e.type === "status_changed" && e.to_status)
    .map((e) => ({ text: EVENT_TEXT[e.to_status!] ?? e.to_status!, at: e.created_at }));
  const base = [{ text: "Mottatt", at: o.created_at }];
  if (fromEvents.length) return [...base, ...fromEvents];
  const stamps: [string, string | null][] = [
    ["Startet på kjøkkenet", o.accepted_at],
    ["Klar", o.ready_at],
    ["Hentet av sjåfør", o.driver_pickup_at],
    ["Fullført", o.completed_at],
    ["Kansellert", o.cancelled_at],
  ];
  return [...base, ...stamps.filter(([, at]) => at).map(([text, at]) => ({ text, at: at! }))].sort((a, b) => a.at.localeCompare(b.at));
}
