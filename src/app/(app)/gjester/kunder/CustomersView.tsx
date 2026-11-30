"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, Loader2, Search, Trash2, UserRound } from "lucide-react";
import { CHANNEL_LABEL, STATUS, type SalesChannel } from "@/lib/orders";
import { formatKr, formatOrderTime, formatPhone, osloDateString } from "@/lib/format";
import { PageHeader } from "@/components/shell/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { Sheet } from "@/components/ui/Sheet";
import { Switch } from "@/components/ui/Switch";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { forgetCustomer, getCustomerOrders, saveCustomer } from "../actions";

export type Customer = {
  id: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  platform: "ios" | "android" | "web" | "pos";
  reward_balance_ore: number;
  marketing_consent: boolean;
  note: string | null;
  created_at: string;
  orders_count: number;
  total_ore: number;
  first_order_at: string | null;
  last_order_at: string | null;
  top_channel: SalesChannel | null;
};

const PLATFORM: Record<Customer["platform"], string> = { ios: "iPhone", android: "Android", web: "Nett", pos: "Kasse" };
type Sort = "last" | "orders" | "total" | "name" | "new";
type Segment = "all" | "new" | "regular" | "inactive" | "consent";

const DAY = 86_400_000;
const fmtDate = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("nb-NO", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Oslo" }).format(new Date(iso)) : "–";

export function CustomersView({ crumbs, customers, canEdit }: { crumbs: string[]; customers: Customer[]; canEdit: boolean }) {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<Sort>("last");
  const [segment, setSegment] = useState<Segment>("all");
  const [open, setOpen] = useState<Customer | null>(null);
  // Fast referansetid for hele visningen (unngår Date.now() i hver rad)
  const [now] = useState(() => Date.now());

  const isNew = (c: Customer) => now - new Date(c.created_at).getTime() < 30 * DAY;
  const isInactive = (c: Customer) => !c.last_order_at || now - new Date(c.last_order_at).getTime() > 60 * DAY;

  const kpi = useMemo(() => {
    const buyers = customers.filter((c) => c.orders_count > 0);
    return {
      total: customers.length,
      fresh: customers.filter(isNew).length,
      returning: buyers.length ? Math.round((buyers.filter((c) => c.orders_count >= 2).length / buyers.length) * 100) : 0,
      avg: buyers.length ? Math.round(buyers.reduce((s, c) => s + c.total_ore, 0) / buyers.length) : 0,
      consent: customers.filter((c) => c.marketing_consent).length,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customers, now]);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase().replace(/\s/g, "");
    const rows = customers.filter((c) => {
      if (segment === "new" && !isNew(c)) return false;
      if (segment === "regular" && c.orders_count < 3) return false;
      if (segment === "inactive" && !isInactive(c)) return false;
      if (segment === "consent" && !c.marketing_consent) return false;
      return !s || `${c.name ?? ""}${c.phone ?? ""}${c.email ?? ""}`.toLowerCase().replace(/\s/g, "").includes(s);
    });
    const by: Record<Sort, (a: Customer, b: Customer) => number> = {
      last: (a, b) => (b.last_order_at ?? "").localeCompare(a.last_order_at ?? ""),
      orders: (a, b) => b.orders_count - a.orders_count,
      total: (a, b) => b.total_ore - a.total_ore,
      name: (a, b) => (a.name ?? "~").localeCompare(b.name ?? "~", "nb"),
      new: (a, b) => b.created_at.localeCompare(a.created_at),
    };
    return rows.sort(by[sort]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customers, q, sort, segment, now]);

  function exportCsv() {
    const head = ["Navn", "Telefon", "E-post", "Ordrer", "Omsetning (kr)", "Siste ordre", "Samtykke markedsføring"];
    const esc = (v: string) => (/[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
    const lines = list.map((c) =>
      [c.name ?? "", formatPhone(c.phone), c.email ?? "", String(c.orders_count), (c.total_ore / 100).toFixed(2).replace(".", ","), c.last_order_at ? osloDateString(new Date(c.last_order_at)) : "", c.marketing_consent ? "Ja" : "Nei"]
        .map(esc)
        .join(";"),
    );
    const blob = new Blob(["﻿" + [head.join(";"), ...lines].join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `kunder-${osloDateString()}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const selectClass = cn(inputClass.replace("w-full", "w-auto"), "h-9 pr-8 text-[13px]");
  const segments: { key: Segment; label: string }[] = [
    { key: "all", label: "Alle" },
    { key: "new", label: "Nye" },
    { key: "regular", label: "Faste (3+)" },
    { key: "inactive", label: "Ikke sett på 60 dager" },
    { key: "consent", label: "Samtykke" },
  ];

  return (
    <>
      <PageHeader
        crumbs={crumbs}
        actions={canEdit && list.length > 0 && <Button onClick={exportCsv}><Download className="size-4" /> Eksporter</Button>}
      />
      <div className="space-y-4 p-4 sm:p-6 lg:p-8">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi label="Kunder" value={kpi.total.toLocaleString("nb-NO")} sub={`${kpi.fresh} nye siste 30 dager`} />
          <Kpi label="Kommer tilbake" value={`${kpi.returning} %`} sub="har bestilt 2 ganger eller mer" />
          <Kpi label="Snitt per kunde" value={formatKr(kpi.avg)} sub="total omsetning" />
          <Kpi label="Samtykke" value={kpi.consent.toLocaleString("nb-NO")} sub="kan få markedsføring" />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
            <input type="search" className={cn(inputClass, "h-9 w-60 pl-9 text-[13px]")} placeholder="Søk navn, telefon eller e-post" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Søk" />
          </div>
          <div className="flex flex-wrap gap-1 rounded-xl bg-card-muted p-1" role="tablist" aria-label="Utvalg">
            {segments.map((s) => (
              <button key={s.key} role="tab" aria-selected={segment === s.key} onClick={() => setSegment(s.key)}
                className={cn("rounded-lg px-2.5 py-1 text-[13px] font-medium", segment === s.key ? "bg-card text-ink shadow-sm" : "text-muted hover:text-ink")}>
                {s.label}
              </button>
            ))}
          </div>
          <select aria-label="Sorter" className={selectClass} value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="last">Siste ordre</option>
            <option value="orders">Flest ordrer</option>
            <option value="total">Høyest omsetning</option>
            <option value="new">Nyeste kunder</option>
            <option value="name">Navn A–Å</option>
          </select>
          <span className="ml-auto text-[13px] text-muted">{list.length} kunder</span>
        </div>

        {list.length === 0 ? (
          <Card className="p-0">
            <EmptyState icon={UserRound} title={customers.length ? "Ingen treff" : "Ingen kunder ennå"} text={customers.length ? "Prøv et annet søk eller utvalg." : "Kunder vises her etter første bestilling."} />
          </Card>
        ) : (
          <Card className="overflow-hidden p-0">
            <table className="w-full text-[13px]">
              <thead className="border-b border-line bg-card-muted text-left text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Kunde</th>
                  <th className="hidden px-4 py-3 font-medium md:table-cell">Kanal</th>
                  <th className="px-4 py-3 text-right font-medium">Ordrer</th>
                  <th className="hidden px-4 py-3 text-right font-medium sm:table-cell">Omsetning</th>
                  <th className="hidden px-4 py-3 font-medium lg:table-cell">Siste ordre</th>
                  <th className="hidden px-4 py-3 text-right font-medium lg:table-cell">Bonus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {list.slice(0, 300).map((c) => (
                  <tr key={c.id} className="cursor-pointer hover:bg-card-muted/60" onClick={() => setOpen(c)}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-ink">{c.name || "Uten navn"}</span>
                        {isNew(c) && <Badge tone="ok">Ny</Badge>}
                      </div>
                      <div className="text-muted">{formatPhone(c.phone) || c.email || "–"}</div>
                    </td>
                    <td className="hidden px-4 py-3 text-muted md:table-cell">{c.top_channel ? CHANNEL_LABEL[c.top_channel] : PLATFORM[c.platform]}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{c.orders_count}</td>
                    <td className="hidden px-4 py-3 text-right tabular-nums sm:table-cell">{formatKr(c.total_ore)}</td>
                    <td className="hidden px-4 py-3 text-muted lg:table-cell">{fmtDate(c.last_order_at)}</td>
                    <td className="hidden px-4 py-3 text-right tabular-nums text-muted lg:table-cell">{c.reward_balance_ore ? formatKr(c.reward_balance_ore) : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {list.length > 300 && <p className="border-t border-line px-4 py-3 text-[13px] text-muted">Viser de 300 første. Bruk søk for å finne flere.</p>}
          </Card>
        )}
      </div>
      {open && <CustomerSheet key={open.id} customer={open} canEdit={canEdit} onClose={() => setOpen(null)} />}
    </>
  );
}

function Kpi({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <Card className="p-4">
      <p className="text-[13px] text-muted">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums text-ink">{value}</p>
      <p className="mt-0.5 text-[12px] text-muted">{sub}</p>
    </Card>
  );
}

type OrderLite = Awaited<ReturnType<typeof getCustomerOrders>>[number];

function CustomerSheet({ customer: c, canEdit, onClose }: { customer: Customer; canEdit: boolean; onClose: () => void }) {
  const router = useRouter();
  const [orders, setOrders] = useState<OrderLite[] | null>(null);
  const [name, setName] = useState(c.name ?? "");
  const [email, setEmail] = useState(c.email ?? "");
  const [note, setNote] = useState(c.note ?? "");
  const [consent, setConsent] = useState(c.marketing_consent);
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();

  useEffect(() => {
    let live = true;
    getCustomerOrders(c.id).then((o) => live && setOrders(o));
    return () => {
      live = false;
    };
  }, [c.id]);

  const dirty = name !== (c.name ?? "") || email !== (c.email ?? "") || note !== (c.note ?? "") || consent !== c.marketing_consent;
  const avg = c.orders_count ? Math.round(c.total_ore / c.orders_count) : 0;

  function save() {
    start(async () => {
      const r = await saveCustomer({ id: c.id, name, email, note, marketing_consent: consent });
      toast(r.message, r.ok ? "ok" : "error");
      if (r.ok) {
        router.refresh();
        onClose();
      }
    });
  }
  function forget() {
    start(async () => {
      const r = await forgetCustomer(c.id);
      toast(r.message, r.ok ? "ok" : "error");
      if (r.ok) {
        router.refresh();
        onClose();
      }
    });
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={c.name || "Uten navn"}
      subtitle={`${formatPhone(c.phone) || "Uten telefon"} · kunde siden ${fmtDate(c.created_at)}`}
      footer={
        canEdit && (
          <div className="flex items-center gap-2">
            <Button variant="ghost" className="text-crit-fg" onClick={() => setConfirm(true)}><Trash2 className="size-4" /> Slett kunde</Button>
            <Button variant="primary" className="ml-auto" disabled={!dirty || pending} onClick={save}>
              {pending && <Loader2 className="size-4 animate-spin" />} Lagre
            </Button>
          </div>
        )
      }
    >
      <div className="space-y-6">
        <div className="grid grid-cols-3 gap-2 text-center">
          {[
            ["Ordrer", String(c.orders_count)],
            ["Omsetning", formatKr(c.total_ore)],
            ["Snitt", formatKr(avg)],
          ].map(([l, v]) => (
            <div key={l} className="rounded-2xl bg-card-muted px-2 py-3">
              <p className="text-[12px] text-muted">{l}</p>
              <p className="mt-0.5 font-semibold tabular-nums text-ink">{v}</p>
            </div>
          ))}
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-[13px]">
          <dt className="text-muted">Bonussaldo</dt><dd className="text-right tabular-nums">{formatKr(c.reward_balance_ore)}</dd>
          <dt className="text-muted">Registrert via</dt><dd className="text-right">{PLATFORM[c.platform]}</dd>
          <dt className="text-muted">Mest brukte kanal</dt><dd className="text-right">{c.top_channel ? CHANNEL_LABEL[c.top_channel] : "–"}</dd>
          <dt className="text-muted">Første ordre</dt><dd className="text-right">{fmtDate(c.first_order_at)}</dd>
        </dl>

        <div className="space-y-3">
          <div>
            <label htmlFor="c-name" className="mb-1.5 block text-sm font-medium">Navn</label>
            <input id="c-name" className={inputClass} value={name} onChange={(e) => setName(e.target.value)} disabled={!canEdit} maxLength={80} />
          </div>
          <div>
            <label htmlFor="c-email" className="mb-1.5 block text-sm font-medium">E-post</label>
            <input id="c-email" type="email" className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} disabled={!canEdit} />
          </div>
          <div>
            <label htmlFor="c-note" className="mb-1.5 block text-sm font-medium">Notat</label>
            <textarea id="c-note" rows={3} className={cn(inputClass, "h-auto py-2")} value={note} onChange={(e) => setNote(e.target.value)} disabled={!canEdit} maxLength={1000}
              placeholder="F.eks. allergier eller faste ønsker" />
          </div>
          <Switch checked={consent} onChange={setConsent} disabled={!canEdit} label="Samtykke til markedsføring" description="Kunden har sagt ja til nyheter og tilbud." />
        </div>

        <div>
          <h3 className="mb-2 text-sm font-semibold">Siste ordrer</h3>
          {orders === null ? (
            <p className="text-[13px] text-muted">Henter …</p>
          ) : orders.length === 0 ? (
            <p className="text-[13px] text-muted">Ingen ordrer.</p>
          ) : (
            <ul className="divide-y divide-line rounded-2xl border border-line text-[13px]">
              {orders.map((o) => (
                <li key={o.id} className="flex items-center gap-3 px-3 py-2.5">
                  <span className="w-14 font-medium tabular-nums">#{o.order_number}</span>
                  <span className="flex-1 text-muted">{formatOrderTime(o.created_at)} · {CHANNEL_LABEL[o.channel]}</span>
                  <Badge tone={STATUS[o.status].tone}>{STATUS[o.status].label}</Badge>
                  <span className="w-20 text-right tabular-nums">{formatKr(o.total_ore)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <Modal open={confirm} onClose={() => setConfirm(false)} title="Slette kunden?">
        <p className="text-sm text-muted">
          Kunden slettes, og navn, telefon og adresse fjernes fra alle ordrene. Ordrene beholdes for regnskapet. Bonussaldoen på {formatKr(c.reward_balance_ore)} går tapt. Dette kan ikke angres.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={() => setConfirm(false)}>Avbryt</Button>
          <Button variant="primary" className="bg-crit-fg hover:bg-crit-fg/90" disabled={pending} onClick={forget}>
            {pending && <Loader2 className="size-4 animate-spin" />} Slett kunde
          </Button>
        </div>
      </Modal>
    </Sheet>
  );
}
