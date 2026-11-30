"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AlertTriangle, ChevronLeft, ChevronRight, ExternalLink, Plus, Receipt, Search, X } from "lucide-react";
import type { OrderRow } from "@/lib/data/orders";
import type { Menu } from "@/lib/data/menu";
import { CHANNEL_LABEL, DELIVERY_LABEL, STATUS, formatMinutes, formatOrderNumber, minutesBetween, type OrderStatus, type SalesChannel } from "@/lib/orders";
import { addDays, formatDayLong, formatKr, formatOrderTime, formatPhone, osloDateString } from "@/lib/format";
import { PageHeader } from "@/components/shell/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { OrderSheet } from "./OrderSheet";
import { NewOrderSheet } from "./NewOrderSheet";

type Props = {
  crumbs: string[];
  orders: OrderRow[];
  date: string;
  q: string;
  followUp: boolean;
  followUpCount: number;
  menu: Menu;
};

type StatusFilter = "all" | "active" | "completed" | "cancelled";

export function OrdersView({ crumbs, orders, date, q, followUp, followUpCount, menu }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, start] = useTransition();
  const [search, setSearch] = useState(q);
  const [status, setStatus] = useState<StatusFilter>("all");
  const [channel, setChannel] = useState<SalesChannel | "all">("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const today = osloDateString();

  const go = (params: Record<string, string | undefined>) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v);
    start(() => router.replace(`${pathname}${sp.size ? `?${sp}` : ""}`));
  };

  // Søk på ordrenummer eller telefon (kort pause før søket sendes)
  useEffect(() => {
    if (search.trim() === q) return;
    const t = setTimeout(() => go({ q: search.trim() || undefined, dato: search.trim() ? undefined : date !== today ? date : undefined }), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const rows = useMemo(
    () =>
      orders.filter((o) => {
        if (channel !== "all" && o.channel !== channel) return false;
        if (status === "active") return ["new", "in_progress", "ready"].includes(o.status);
        if (status === "completed") return o.status === "completed";
        if (status === "cancelled") return o.status === "cancelled";
        return true;
      }),
    [orders, status, channel],
  );

  const sum = rows.filter((o) => o.status !== "cancelled").reduce((s, o) => s + o.total_ore, 0);
  const mode = followUp ? "followup" : q ? "search" : "date";
  const selectClass = cn(inputClass.replace("w-full", "w-auto"), "h-9 pr-8 text-[13px]");

  return (
    <>
      <PageHeader
        crumbs={crumbs}
        actions={
          <>
            <Button
              onClick={() => go(followUp ? {} : { oppfolging: "1" })}
              className={cn(followUpCount > 0 && !followUp && "border-warn-fg/40 bg-warn-bg text-warn-fg hover:bg-warn-bg/80", followUp && "border-accent")}
              aria-pressed={followUp}
            >
              <AlertTriangle className="size-4" />
              Trenger oppfølging ({followUpCount})
            </Button>
            <Button variant="primary" onClick={() => setCreating(true)}>
              <Plus className="size-4" />
              Ny bestilling
            </Button>
          </>
        }
      />

      <div className="space-y-4 p-4 sm:p-6 lg:p-8">
        {/* Verktøylinje: søk, filter, datovelger og teller */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              inputMode="numeric"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Ordrenummer eller telefon"
              aria-label="Søk på ordrenummer eller telefon"
              className={cn(inputClass, "h-9 w-60 pl-9 text-[13px]")}
            />
          </div>
          <select aria-label="Status" className={selectClass} value={status} onChange={(e) => setStatus(e.target.value as StatusFilter)}>
            <option value="all">Alle statuser</option>
            <option value="active">Aktive</option>
            <option value="completed">Fullført</option>
            <option value="cancelled">Kansellert</option>
          </select>
          <select aria-label="Kanal" className={selectClass} value={channel} onChange={(e) => setChannel(e.target.value as SalesChannel | "all")}>
            <option value="all">Alle kanaler</option>
            {Object.entries(CHANNEL_LABEL).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>

          {mode === "date" ? (
            <div className="flex items-center rounded-xl border border-line bg-card">
              <button className="rounded-l-xl p-2 text-muted hover:bg-card-muted hover:text-ink" aria-label="Forrige dag" onClick={() => go({ dato: addDays(date, -1) })}>
                <ChevronLeft className="size-4" />
              </button>
              <label className="relative flex h-9 cursor-pointer items-center px-2 text-[13px] font-medium text-ink first-letter:uppercase">
                {date === today ? "I dag · " : ""}
                {formatDayLong(new Date(`${date}T12:00:00Z`))}
                <input
                  type="date"
                  value={date}
                  max={today}
                  onChange={(e) => e.target.value && go({ dato: e.target.value === today ? undefined : e.target.value })}
                  className="absolute inset-0 cursor-pointer opacity-0"
                  aria-label="Velg dato"
                />
              </label>
              <button
                className="rounded-r-xl p-2 text-muted hover:bg-card-muted hover:text-ink disabled:opacity-40"
                aria-label="Neste dag"
                disabled={date >= today}
                onClick={() => go({ dato: addDays(date, 1) === today ? undefined : addDays(date, 1) })}
              >
                <ChevronRight className="size-4" />
              </button>
            </div>
          ) : (
            <button onClick={() => { setSearch(""); go({}); }} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-card-muted px-3 text-[13px] font-medium text-ink">
              {mode === "followup" ? "Viser alle som trenger oppfølging" : `Søk: «${q}»`}
              <X className="size-3.5" />
            </button>
          )}

          <p className="ml-auto text-[13px] text-muted tabular" aria-live="polite">
            {rows.length} {rows.length === 1 ? "ordre" : "ordrer"} · {formatKr(sum)}
          </p>
        </div>

        {pending ? (
          <Card className="space-y-3 p-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </Card>
        ) : rows.length === 0 ? (
          <Card className="p-0">
            <EmptyState
              icon={Receipt}
              title={mode === "followup" ? "Ingenting trenger oppfølging" : "Fant ingen ordrer"}
              text={mode === "search" ? "Sjekk ordrenummeret eller telefonnummeret." : "Ordrer vises her når gjester bestiller."}
            />
          </Card>
        ) : (
          <>
            {/* Tabell (skrivebord) */}
            <Card className="hidden overflow-hidden p-0 lg:block">
              <div className="overflow-x-auto">
                <table className="w-full text-[13px]">
                  <thead className="border-b border-line bg-card-muted text-left text-muted">
                    <tr>
                      {["Ordre", "Status", "Kunde", "Opprettet", "Levering", "Beløp", "Total tid", "Kjøretid", "Henting (sjåfør)", "Sporing"].map((h, i) => (
                        <th key={h} className={cn("px-4 py-3 font-medium whitespace-nowrap", i === 5 && "text-right")}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {rows.map((o) => (
                      <OrderTableRow key={o.id} o={o} today={today} onOpen={() => setOpenId(o.id)} />
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            {/* Kort (mobil og nettbrett) */}
            <ul className="space-y-2 lg:hidden">
              {rows.map((o) => (
                <li key={o.id}>
                  <button onClick={() => setOpenId(o.id)} className="w-full rounded-[var(--radius-card)] border border-line bg-card p-4 text-left">
                    <span className="flex items-center gap-2">
                      <span className="font-semibold text-ink tabular">{formatOrderNumber(o.order_number)}</span>
                      <Badge tone={STATUS[o.status].tone}>{STATUS[o.status].label}</Badge>
                      {o.needs_follow_up && <AlertTriangle className="size-4 text-warn-fg" aria-label="Trenger oppfølging" />}
                      <span className="ml-auto font-semibold text-ink tabular">{formatKr(o.total_ore)}</span>
                    </span>
                    <span className="mt-1.5 block text-[13px] text-muted">
                      {CHANNEL_LABEL[o.channel]} · {DELIVERY_LABEL[o.delivery_type]} · {formatOrderTime(o.created_at, today)}
                      {o.customer_name && ` · ${o.customer_name}`}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      {openId && <OrderSheet id={openId} onClose={() => setOpenId(null)} />}
      {creating && <NewOrderSheet menu={menu} onClose={() => setCreating(false)} onCreated={() => setCreating(false)} />}
    </>
  );
}

function OrderTableRow({ o, today, onOpen }: { o: OrderRow; today: string; onOpen: () => void }) {
  const end = o.completed_at ?? o.cancelled_at;
  const total = o.status === "cancelled" ? null : minutesBetween(o.created_at, end ?? new Date());
  const drive = o.delivery_type === "delivery" && o.driver_pickup_at && o.completed_at ? minutesBetween(o.driver_pickup_at, o.completed_at) : null;
  const active = !end;
  const late = active && total !== null && total > 25;

  return (
    <tr onClick={onOpen} className="cursor-pointer hover:bg-card-muted">
      <td className="px-4 py-3 whitespace-nowrap">
        <button onClick={onOpen} className="font-semibold text-ink tabular hover:underline">{formatOrderNumber(o.order_number)}</button>
        <span className="block text-[12px] text-muted">{CHANNEL_LABEL[o.channel]}</span>
      </td>
      <td className="px-4 py-3">
        <span className="flex items-center gap-1.5">
          <Badge tone={STATUS[o.status].tone}>{STATUS[o.status].label}</Badge>
          {o.needs_follow_up && <AlertTriangle className="size-4 text-warn-fg" aria-label="Trenger oppfølging" />}
        </span>
      </td>
      <td className="max-w-[160px] px-4 py-3">
        <span className="block truncate text-ink">{o.customer_name ?? "–"}</span>
        {o.customer_phone && <span className="block text-[12px] text-muted tabular">{formatPhone(o.customer_phone)}</span>}
      </td>
      <td className="px-4 py-3 whitespace-nowrap text-ink tabular">{formatOrderTime(o.created_at, today)}</td>
      <td className="px-4 py-3 whitespace-nowrap">
        <span className="block text-ink">{DELIVERY_LABEL[o.delivery_type]}</span>
        {o.requested_at && <span className="block text-[12px] text-muted tabular">Ønsket {formatOrderTime(o.requested_at, today)}</span>}
      </td>
      <td className="px-4 py-3 text-right font-medium whitespace-nowrap text-ink tabular">{formatKr(o.total_ore)}</td>
      <td className={cn("px-4 py-3 whitespace-nowrap tabular", late ? "font-medium text-crit-fg" : "text-ink")}>{formatMinutes(total)}</td>
      <td className="px-4 py-3 whitespace-nowrap text-ink tabular">{formatMinutes(drive)}</td>
      <td className="px-4 py-3 whitespace-nowrap">
        {o.driver_name ? (
          <>
            <span className="block text-ink">{o.driver_name}</span>
            {o.driver_pickup_at && <span className="block text-[12px] text-muted tabular">{formatOrderTime(o.driver_pickup_at, today)}</span>}
          </>
        ) : (
          <span className="text-muted">–</span>
        )}
      </td>
      <td className="px-4 py-3">
        {o.tracking_url ? (
          <a href={o.tracking_url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="inline-flex items-center gap-1 text-accent hover:underline" aria-label={`Sporing for ${formatOrderNumber(o.order_number)}`}>
            Spor <ExternalLink className="size-3.5" />
          </a>
        ) : (
          <span className="text-muted">–</span>
        )}
      </td>
    </tr>
  );
}

export type { OrderStatus };
