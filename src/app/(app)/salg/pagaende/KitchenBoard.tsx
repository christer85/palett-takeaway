"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChefHat, Clock, Loader2, MapPin, RefreshCw, StickyNote } from "lucide-react";
import type { ActiveOrder } from "@/lib/data/orders";
import { CHANNEL_LABEL, DELIVERY_LABEL, formatMinutes, formatOrderNumber, minutesBetween, nextStep, type OrderStatus } from "@/lib/orders";
import { formatTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import { PageHeader } from "@/components/shell/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { setOrderStatus } from "../actions";

const COLUMNS: { status: OrderStatus; title: string; empty: string }[] = [
  { status: "new", title: "Nye", empty: "Nye ordrer dukker opp her med én gang de kommer inn." },
  { status: "in_progress", title: "I arbeid", empty: "Trykk «Start» på en ny ordre for å flytte den hit." },
  { status: "ready", title: "Klar", empty: "Ferdige ordrer venter her til de hentes eller leveres." },
];

const FIELDS =
  "id, order_number, channel, delivery_type, status, customer_name, customer_phone, delivery_address, note, requested_at, accepted_at, ready_at, completed_at, cancelled_at, created_at, driver_name, driver_pickup_at, tracking_url, total_ore, tip_ore, payment_status, payment_method, needs_follow_up, order_items (id, name, quantity, options)";

/** Kjøkkentavle: oppdateres i sanntid via Supabase Realtime. Ett klikk flytter ordren videre. */
export function KitchenBoard({ crumbs, initial, locationId }: { crumbs: string[]; initial: ActiveOrder[]; locationId: string }) {
  const [orders, setOrders] = useState(initial);
  const [live, setLive] = useState<"connecting" | "live" | "offline">("connecting");
  const [updatedAt, setUpdatedAt] = useState(() => new Date());
  const [loading, setLoading] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const known = useRef(new Set(initial.map((o) => o.id)));
  const [supabase] = useState(() => createClient());

  const refetch = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("orders")
      .select(FIELDS)
      .eq("location_id", locationId)
      .in("status", ["new", "in_progress", "ready"])
      .order("created_at");
    setLoading(false);
    if (error) return toast("Kunne ikke oppdatere tavla.", "error");
    const incoming = (data as ActiveOrder[]).filter((o) => !known.current.has(o.id)).map((o) => o.id);
    incoming.forEach((id) => known.current.add(id));
    if (incoming.length) {
      setFresh((s) => new Set([...s, ...incoming]));
      setTimeout(() => setFresh((s) => new Set([...s].filter((id) => !incoming.includes(id)))), 8000);
    }
    setOrders(data as ActiveOrder[]);
    setUpdatedAt(new Date());
  }, [supabase, locationId]);

  // Sanntid: hent tavla på nytt når en ordre på stedet endres
  useEffect(() => {
    const channel = supabase
      .channel(`kitchen:${locationId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: `location_id=eq.${locationId}` }, () => {
        refetch();
      })
      .subscribe((status) => setLive(status === "SUBSCRIBED" ? "live" : status === "CLOSED" || status === "CHANNEL_ERROR" || status === "TIMED_OUT" ? "offline" : "connecting"));
    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, locationId, refetch]);

  // Tidtakere på kortene
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  async function advance(o: ActiveOrder) {
    const step = nextStep(o.status, o.delivery_type);
    if (!step || busy.has(o.id)) return;
    setBusy((s) => new Set(s).add(o.id));
    // Flytt med én gang; tilbakestilles hvis lagringen feiler
    setOrders((list) => (step.to === "completed" ? list.filter((x) => x.id !== o.id) : list.map((x) => (x.id === o.id ? { ...x, status: step.to } : x))));
    const res = await setOrderStatus(o.id, o.status, step.to);
    setBusy((s) => {
      const n = new Set(s);
      n.delete(o.id);
      return n;
    });
    if (!res.ok) {
      toast(res.message ?? "Kunne ikke flytte ordren.", "error");
      refetch();
    } else if (step.to === "completed") toast(`${formatOrderNumber(o.order_number)} er ${step.label.toLowerCase()}.`);
  }

  return (
    <>
      <PageHeader
        crumbs={crumbs}
        status={
          <Badge tone={live === "live" ? "ok" : live === "offline" ? "crit" : "off"}>
            {live === "live" ? "Sanntid" : live === "offline" ? "Frakoblet" : "Kobler til …"}
          </Badge>
        }
        actions={
          <>
            <span className="text-[13px] text-muted tabular">Oppdatert {formatTime(updatedAt)}</span>
            <Button onClick={refetch} disabled={loading}>
              {loading ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
              Oppdater nå
            </Button>
          </>
        }
      />

      <div className="grid flex-1 gap-4 p-4 sm:p-6 lg:grid-cols-3 lg:p-8">
        {COLUMNS.map((col) => {
          const list = orders.filter((o) => o.status === col.status);
          return (
            <section key={col.status} aria-label={col.title} className="flex min-h-[200px] flex-col rounded-[22px] bg-card-muted/70 p-3">
              <h2 className="flex items-center gap-2 px-2 pt-1 pb-3 text-sm font-semibold text-ink">
                {col.title}
                <span className="rounded-full bg-card px-2 text-[12px] text-muted tabular">{list.length}</span>
              </h2>
              {list.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center">
                  <ChefHat className="mb-2 size-6 text-muted/70" strokeWidth={1.5} />
                  <p className="text-[13px] text-muted">{col.empty}</p>
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {list.map((o) => (
                    <OrderCard key={o.id} o={o} now={now} busy={busy.has(o.id)} fresh={fresh.has(o.id)} onAdvance={() => advance(o)} />
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}

function OrderCard({ o, now, busy, fresh, onAdvance }: { o: ActiveOrder; now: Date; busy: boolean; fresh: boolean; onAdvance: () => void }) {
  const step = nextStep(o.status, o.delivery_type);
  const elapsed = minutesBetween(o.created_at, now);
  const late = o.requested_at ? now > new Date(o.requested_at) : elapsed > 25;
  const warn = !late && elapsed > 15;

  return (
    <li
      className={cn(
        "rounded-2xl border bg-card p-4 shadow-sm transition-shadow",
        late ? "border-crit-fg/60" : warn ? "border-warn-fg/50" : "border-line",
        fresh && "ring-2 ring-accent",
      )}
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2">
            <span className="text-lg font-semibold text-ink tabular">{formatOrderNumber(o.order_number)}</span>
            {fresh && <Badge tone="ok">Ny</Badge>}
          </p>
          <p className="text-[13px] text-muted">
            {CHANNEL_LABEL[o.channel]} · {DELIVERY_LABEL[o.delivery_type]}
            {o.customer_name && ` · ${o.customer_name}`}
          </p>
        </div>
        <span
          className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-medium tabular", late ? "bg-crit-bg text-crit-fg" : warn ? "bg-warn-bg text-warn-fg" : "bg-card-muted text-muted")}
          title="Tid siden bestilling"
        >
          <Clock className="size-3" />
          {formatMinutes(elapsed)}
        </span>
      </div>

      {o.requested_at && <p className={cn("mt-1 text-[13px] tabular", late ? "font-medium text-crit-fg" : "text-ink")}>Ønsket kl. {formatTime(new Date(o.requested_at))}</p>}

      <ul className="mt-3 space-y-1 border-t border-line pt-3 text-sm">
        {o.order_items.map((i) => {
          const opts = (Array.isArray(i.options) ? i.options : []) as { name: string }[];
          return (
            <li key={i.id}>
              <span className="font-semibold text-ink tabular">{i.quantity}×</span> <span className="text-ink">{i.name}</span>
              {opts.length > 0 && <span className="block pl-5 text-[12px] text-muted">{opts.map((x) => x.name).join(", ")}</span>}
            </li>
          );
        })}
      </ul>

      {o.note && (
        <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-warn-bg px-2.5 py-1.5 text-[13px] text-warn-fg">
          <StickyNote className="mt-0.5 size-3.5 shrink-0" /> {o.note}
        </p>
      )}
      {o.delivery_type === "delivery" && o.delivery_address && (
        <p className="mt-2 flex items-center gap-1.5 text-[12px] text-muted">
          <MapPin className="size-3.5" /> {o.delivery_address}
        </p>
      )}

      {step && (
        <Button variant={o.status === "ready" ? "secondary" : "primary"} className="mt-3 h-10 w-full" onClick={onAdvance} disabled={busy}>
          {busy && <Loader2 className="size-4 animate-spin" />}
          {step.label}
        </Button>
      )}
    </li>
  );
}
