"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Percent, Plus, Trash2 } from "lucide-react";
import { CHANNEL_LABEL, type SalesChannel } from "@/lib/orders";
import { addDays, formatBp, formatKr, oreToInput, osloDateString, parseKr } from "@/lib/format";
import { toUtc } from "@/lib/period";
import { PageHeader } from "@/components/shell/PageHeader";
import { Badge, type Tone } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { Sheet } from "@/components/ui/Sheet";
import { Switch } from "@/components/ui/Switch";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { deleteDiscount, saveDiscount, setDiscountActive } from "../actions";

export type Discount = {
  id: string;
  name: string;
  kind: "amount" | "percent";
  value: number;
  code: string | null;
  valid_from: string | null;
  valid_to: string | null;
  is_active: boolean;
  usage_count: number;
  usage_limit: number | null;
  channels: SalesChannel[];
  min_order_ore: number;
  created_at: string;
};

type State = "active" | "scheduled" | "ended" | "used" | "off";
const STATE: Record<State, { label: string; tone: Tone }> = {
  active: { label: "Aktiv", tone: "ok" },
  scheduled: { label: "Planlagt", tone: "warn" },
  ended: { label: "Utløpt", tone: "off" },
  used: { label: "Brukt opp", tone: "off" },
  off: { label: "Av", tone: "off" },
};
const CHANNELS: SalesChannel[] = ["web", "pos", "kiosk", "wolt", "foodora"];

function stateOf(d: Discount, now: string): State {
  if (!d.is_active) return "off";
  if (d.usage_limit !== null && d.usage_count >= d.usage_limit) return "used";
  if (d.valid_to && d.valid_to <= now) return "ended";
  if (d.valid_from && d.valid_from > now) return "scheduled";
  return "active";
}

const dateOf = (iso: string | null) => (iso ? osloDateString(new Date(iso)) : "");
const fmt = (iso: string) => new Intl.DateTimeFormat("nb-NO", { day: "numeric", month: "short", timeZone: "Europe/Oslo" }).format(new Date(iso));
function period(d: Discount) {
  // valid_to er eksklusiv (midnatt dagen etter siste dag)
  const last = d.valid_to ? new Date(new Date(d.valid_to).getTime() - 1).toISOString() : null;
  if (!d.valid_from && !last) return "Alltid";
  if (!d.valid_from) return `Til ${fmt(last!)}`;
  if (!last) return `Fra ${fmt(d.valid_from)}`;
  return `${fmt(d.valid_from)} – ${fmt(last)}`;
}
const valueText = (d: Pick<Discount, "kind" | "value">) => (d.kind === "percent" ? formatBp(d.value) : formatKr(d.value));

export function DiscountsView({ crumbs, discounts, canEdit }: { crumbs: string[]; discounts: Discount[]; canEdit: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState<Discount | "new" | null>(null);
  const [filter, setFilter] = useState<"all" | State>("all");
  const [now] = useState(() => new Date().toISOString());
  const [, start] = useTransition();

  const rows = useMemo(() => {
    const order: State[] = ["active", "scheduled", "off", "used", "ended"];
    return discounts
      .map((d) => ({ d, s: stateOf(d, now) }))
      .filter((r) => filter === "all" || r.s === filter)
      .sort((a, b) => order.indexOf(a.s) - order.indexOf(b.s));
  }, [discounts, filter, now]);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const d of discounts) c[stateOf(d, now)] = (c[stateOf(d, now)] ?? 0) + 1;
    return c;
  }, [discounts, now]);
  const totalUses = discounts.reduce((s, d) => s + d.usage_count, 0);

  function toggle(d: Discount, on: boolean) {
    start(async () => {
      const r = await setDiscountActive(d.id, on);
      toast(r.message, r.ok ? "ok" : "error");
      if (r.ok) router.refresh();
    });
  }

  return (
    <>
      <PageHeader crumbs={crumbs} actions={canEdit && <Button variant="primary" onClick={() => setEditing("new")}><Plus className="size-4" /> Ny rabatt</Button>} />
      <div className="space-y-4 p-4 sm:p-6 lg:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1 rounded-xl bg-card-muted p-1" role="tablist" aria-label="Status">
            {(["all", "active", "scheduled", "off", "ended", "used"] as const).map((k) => (
              <button key={k} role="tab" aria-selected={filter === k} onClick={() => setFilter(k)}
                className={cn("rounded-lg px-2.5 py-1 text-[13px] font-medium", filter === k ? "bg-card text-ink shadow-sm" : "text-muted hover:text-ink")}>
                {k === "all" ? "Alle" : STATE[k].label}
                {k !== "all" && counts[k] ? <span className="ml-1 text-muted">{counts[k]}</span> : null}
              </button>
            ))}
          </div>
          <span className="ml-auto text-[13px] text-muted">Brukt {totalUses.toLocaleString("nb-NO")} ganger totalt</span>
        </div>

        {rows.length === 0 ? (
          <Card className="p-0">
            <EmptyState icon={Percent} title="Ingen rabatter" text="Lag en rabattkode eller et automatisk tilbud."
              action={canEdit && <Button variant="primary" onClick={() => setEditing("new")}><Plus className="size-4" /> Ny rabatt</Button>} />
          </Card>
        ) : (
          <Card className="overflow-hidden p-0">
            <table className="w-full text-[13px]">
              <thead className="border-b border-line bg-card-muted text-left text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Rabatt</th>
                  <th className="px-4 py-3 font-medium">Verdi</th>
                  <th className="hidden px-4 py-3 font-medium md:table-cell">Periode</th>
                  <th className="hidden px-4 py-3 font-medium lg:table-cell">Kanaler</th>
                  <th className="hidden px-4 py-3 text-right font-medium sm:table-cell">Brukt</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  {canEdit && <th className="w-14 px-4 py-3"><span className="sr-only">På/av</span></th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map(({ d, s }) => (
                  <tr key={d.id} className="cursor-pointer hover:bg-card-muted/60" onClick={() => setEditing(d)}>
                    <td className="px-4 py-3">
                      <div className="font-medium text-ink">{d.name}</div>
                      <div className="text-muted">
                        {d.code ? <code className="rounded bg-card-muted px-1.5 py-0.5 font-mono text-[12px] text-ink">{d.code}</code> : "Automatisk, uten kode"}
                        {d.min_order_ore > 0 && <span> · fra {formatKr(d.min_order_ore)}</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3 tabular-nums">{valueText(d)}</td>
                    <td className="hidden px-4 py-3 text-muted md:table-cell">{period(d)}</td>
                    <td className="hidden px-4 py-3 text-muted lg:table-cell">{d.channels.map((c) => CHANNEL_LABEL[c]).join(", ")}</td>
                    <td className="hidden px-4 py-3 text-right tabular-nums sm:table-cell">
                      {d.usage_count.toLocaleString("nb-NO")}{d.usage_limit !== null && <span className="text-muted"> / {d.usage_limit}</span>}
                    </td>
                    <td className="px-4 py-3"><Badge tone={STATE[s].tone} dot>{STATE[s].label}</Badge></td>
                    {canEdit && (
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        <Switch checked={d.is_active} onChange={(v) => toggle(d, v)} label={`${d.name} på`} hideLabel />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </div>
      {editing && <DiscountSheet key={editing === "new" ? "new" : editing.id} discount={editing === "new" ? null : editing} canEdit={canEdit} onClose={() => setEditing(null)} />}
    </>
  );
}

function DiscountSheet({ discount: d, canEdit, onClose }: { discount: Discount | null; canEdit: boolean; onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState(d?.name ?? "");
  const [kind, setKind] = useState<"amount" | "percent">(d?.kind ?? "percent");
  const [value, setValue] = useState(d ? (d.kind === "percent" ? String(d.value / 100).replace(".", ",") : oreToInput(d.value)) : "");
  const [useCode, setUseCode] = useState(d ? !!d.code : true);
  const [code, setCode] = useState(d?.code ?? "");
  const [from, setFrom] = useState(dateOf(d?.valid_from ?? null));
  const [to, setTo] = useState(d?.valid_to ? addDays(dateOf(d.valid_to), -1) : "");
  const [limit, setLimit] = useState(d?.usage_limit ? String(d.usage_limit) : "");
  const [minOrder, setMinOrder] = useState(d?.min_order_ore ? oreToInput(d.min_order_ore) : "");
  const [channels, setChannels] = useState<SalesChannel[]>(d?.channels ?? ["web", "pos", "kiosk"]);
  const [active, setActive] = useState(d?.is_active ?? true);
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();

  function save() {
    const v = kind === "percent" ? Math.round(Number(value.replace(",", ".")) * 100) : parseKr(value);
    if (v === null || !Number.isFinite(v)) return toast("Skriv inn en gyldig verdi.", "error");
    const min = minOrder.trim() ? parseKr(minOrder) : 0;
    if (min === null) return toast("Skriv inn et gyldig minstebeløp.", "error");
    start(async () => {
      const r = await saveDiscount({
        id: d?.id,
        name,
        kind,
        value: v,
        code: useCode ? code : "",
        valid_from: from ? toUtc(from) : null,
        valid_to: to ? toUtc(addDays(to, 1)) : null,
        is_active: active,
        usage_limit: limit.trim() ? Number(limit) : null,
        channels,
        min_order_ore: min,
      });
      toast(r.message, r.ok ? "ok" : "error");
      if (r.ok) {
        router.refresh();
        onClose();
      }
    });
  }
  function remove() {
    start(async () => {
      const r = await deleteDiscount(d!.id);
      toast(r.message, r.ok ? "ok" : "error");
      if (r.ok) {
        router.refresh();
        onClose();
      }
    });
  }
  function suggest() {
    const base = name.toUpperCase().normalize("NFD").replace(/[^A-Z0-9]/g, "").slice(0, 8) || "PALETT";
    setCode(`${base}${Math.floor(10 + Math.random() * 90)}`);
  }

  const label = "mb-1.5 block text-sm font-medium";
  return (
    <Sheet
      open
      onClose={onClose}
      title={d ? d.name : "Ny rabatt"}
      subtitle={d ? `Brukt ${d.usage_count} ganger` : undefined}
      footer={
        canEdit && (
          <div className="flex items-center gap-2">
            {d && <Button variant="ghost" className="text-crit-fg" onClick={() => setConfirm(true)}><Trash2 className="size-4" /> Slett</Button>}
            <Button className="ml-auto" onClick={onClose}>Avbryt</Button>
            <Button variant="primary" onClick={save} disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />} {d ? "Lagre" : "Opprett"}</Button>
          </div>
        )
      }
    >
      <fieldset disabled={!canEdit} className="space-y-5">
        <div>
          <label htmlFor="d-name" className={label}>Navn</label>
          <input id="d-name" className={inputClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="F.eks. Studentrabatt" />
          <p className="mt-1 text-[13px] text-muted">Vises for gjesten i handlekurven.</p>
        </div>

        <div>
          <span className={label}>Type</span>
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-card-muted p-1">
            {([["percent", "Prosent"], ["amount", "Kronebeløp"]] as const).map(([k, l]) => (
              <button type="button" key={k} onClick={() => setKind(k)} aria-pressed={kind === k}
                className={cn("rounded-lg py-1.5 text-sm font-medium", kind === k ? "bg-card text-ink shadow-sm" : "text-muted")}>{l}</button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="d-val" className={label}>{kind === "percent" ? "Rabatt i prosent" : "Rabatt i kroner"}</label>
            <div className="relative">
              <input id="d-val" inputMode="decimal" className={inputClass + " pr-10"} value={value} onChange={(e) => setValue(e.target.value)} />
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted">{kind === "percent" ? "%" : "kr"}</span>
            </div>
          </div>
          <div>
            <label htmlFor="d-min" className={label}>Minste bestilling</label>
            <div className="relative">
              <input id="d-min" inputMode="decimal" className={inputClass + " pr-10"} value={minOrder} onChange={(e) => setMinOrder(e.target.value)} placeholder="0" />
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted">kr</span>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <Switch checked={useCode} onChange={setUseCode} label="Krever rabattkode" description={useCode ? "Gjesten skriver inn koden i kassen." : "Rabatten trekkes automatisk når vilkårene er oppfylt."} />
          {useCode && (
            <div className="flex gap-2">
              <input aria-label="Rabattkode" className={cn(inputClass, "font-mono uppercase")} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={20} placeholder="STUDENT" />
              <Button type="button" onClick={suggest}>Foreslå</Button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="d-from" className={label}>Fra og med</label>
            <input id="d-from" type="date" className={inputClass} value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div>
            <label htmlFor="d-to" className={label}>Til og med</label>
            <input id="d-to" type="date" className={inputClass} value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
          </div>
          <p className="col-span-2 -mt-1 text-[13px] text-muted">La datoene stå tomme for en rabatt uten sluttdato.</p>
        </div>

        <div>
          <label htmlFor="d-limit" className={label}>Maks antall bruk</label>
          <input id="d-limit" inputMode="numeric" className={inputClass} value={limit} onChange={(e) => setLimit(e.target.value.replace(/\D/g, ""))} placeholder="Ubegrenset" />
        </div>

        <fieldset>
          <legend className={label}>Kanaler</legend>
          <div className="flex flex-wrap gap-2">
            {CHANNELS.map((ch) => {
              const on = channels.includes(ch);
              return (
                <label key={ch} className="flex cursor-pointer items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm has-[:checked]:border-accent">
                  <input type="checkbox" className="accent-[var(--accent)]" checked={on} onChange={() => setChannels(on ? channels.filter((c) => c !== ch) : [...channels, ch])} />
                  {CHANNEL_LABEL[ch]}
                </label>
              );
            })}
          </div>
          {(channels.includes("wolt") || channels.includes("foodora")) && (
            <p className="mt-1.5 text-[13px] text-muted">Rabatter på Wolt og Foodora må også settes opp hos dem når kanalen er koblet til.</p>
          )}
        </fieldset>

        <Switch checked={active} onChange={setActive} label="Rabatten er på" />
      </fieldset>

      <Modal open={confirm} onClose={() => setConfirm(false)} title="Slette rabatten?">
        <p className="text-sm text-muted">«{d?.name}» slettes. Ordrer som allerede har fått rabatten, endres ikke. Vil du heller beholde historikken, kan du slå rabatten av.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={() => setConfirm(false)}>Avbryt</Button>
          <Button variant="primary" className="bg-crit-fg hover:bg-crit-fg/90" onClick={remove} disabled={pending}>Slett</Button>
        </div>
      </Modal>
    </Sheet>
  );
}
