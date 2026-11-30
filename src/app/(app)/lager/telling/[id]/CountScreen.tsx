"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Eye, EyeOff, Loader2, Search, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/shell/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button, buttonClass } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { toast } from "@/components/ui/Toast";
import { PrintButton } from "@/components/ik/PrintButton";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { formatKr } from "@/lib/format";
import { ikDateTime } from "@/lib/ik";
import { formatQty, numToInput, parseNum } from "@/lib/stock";
import { discardCount, finishCount, setCounted } from "../../actions";

type Line = {
  id: string;
  item_id: string;
  name: string;
  article_no: string | null;
  base_unit: string;
  order_unit_name: string;
  order_unit_factor: number;
  unit_cost: number | null;
  category: string;
  shelf: string | null;
  counted: number | null;
  expected: number | null;
  current: number;
  counted_by: string | null;
};
type Count = { id: string; status: string; title: string | null; created_at: string; finished_at: string | null; created_by: string; finished_by: string | null };

export function CountScreen({ crumbs, count, lines }: { crumbs: string[]; count: Count; lines: Line[] }) {
  if (count.status !== "pagar") return <CountResult crumbs={crumbs} count={count} lines={lines} />;
  return <CountInProgress crumbs={crumbs} count={count} lines={lines} />;
}

function CountInProgress({ crumbs, count, lines }: { crumbs: string[]; count: Count; lines: Line[] }) {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(lines.map((l) => [l.id, numToInput(l.counted)])));
  const [saved, setSaved] = useState<Record<string, number | null>>(() => Object.fromEntries(lines.map((l) => [l.id, l.counted])));
  const [saving, setSaving] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"alle" | "ikke" | "talt">("alle");
  const [showExpected, setShowExpected] = useState(false);
  const [confirm, setConfirm] = useState<"finish" | "discard" | null>(null);
  const [pending, start] = useTransition();

  const countedN = Object.values(saved).filter((v) => v !== null).length;

  async function commit(l: Line) {
    const raw = (values[l.id] ?? "").trim();
    const n = raw === "" ? null : parseNum(raw);
    if (raw !== "" && (n === null || n < 0)) return setErrors((e) => ({ ...e, [l.id]: true }));
    setErrors((e) => ({ ...e, [l.id]: false }));
    if (n === saved[l.id]) return;
    setSaving((s) => ({ ...s, [l.id]: true }));
    const r = await setCounted(l.id, n);
    setSaving((s) => ({ ...s, [l.id]: false }));
    if (!r.ok) {
      setErrors((e) => ({ ...e, [l.id]: true }));
      return toast(r.message ?? "Kunne ikke lagre.", "error");
    }
    setSaved((s) => ({ ...s, [l.id]: n }));
  }

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return lines.filter((l) => {
      if (filter === "ikke" && saved[l.id] !== null) return false;
      if (filter === "talt" && saved[l.id] === null) return false;
      return !q || l.name.toLowerCase().includes(q) || l.article_no?.toLowerCase().includes(q) || l.shelf?.toLowerCase().includes(q);
    });
  }, [lines, query, filter, saved]);

  const groups = useMemo(() => {
    const m = new Map<string, Line[]>();
    for (const l of visible) m.set(l.category, [...(m.get(l.category) ?? []), l]);
    return [...m.entries()];
  }, [visible]);

  const deviations = lines
    .filter((l) => saved[l.id] !== null && saved[l.id] !== l.current)
    .map((l) => ({ ...l, diff: (saved[l.id] as number) - l.current }));
  const valueDiff = deviations.reduce((s, d) => s + (d.unit_cost !== null ? d.diff * d.unit_cost : 0), 0);

  return (
    <>
      <PageHeader
        crumbs={crumbs}
        actions={
          <>
            <Button variant="ghost" onClick={() => setConfirm("discard")}><Trash2 className="size-4" /> Forkast</Button>
            <Button variant="primary" onClick={() => setConfirm("finish")} disabled={countedN === 0}><Check className="size-4" /> Fullfør</Button>
          </>
        }
      />
      <div className="mx-auto w-full max-w-3xl space-y-4 p-4 sm:p-6 lg:p-8">
        <div>
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-ink">{countedN} av {lines.length} talt</span>
            <span className="text-muted">Startet {ikDateTime(count.created_at)} av {count.created_by}</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-card-muted">
            <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${lines.length ? (countedN / lines.length) * 100 : 0}%` }} />
          </div>
        </div>

        <div className="sticky top-0 z-10 -mx-4 flex flex-wrap items-center gap-2 bg-surface px-4 py-2 sm:mx-0 sm:px-0">
          <div className="relative min-w-48 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
            <input className={cn(inputClass, "h-10 pl-9")} placeholder="Søk vare, art.nr eller plassering" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <div className="inline-flex rounded-xl border border-line bg-card p-0.5">
            {([["alle", "Alle"], ["ikke", "Ikke talt"], ["talt", "Talt"]] as const).map(([k, label]) => (
              <button key={k} type="button" onClick={() => setFilter(k)} className={cn("h-8 rounded-lg px-3 text-sm font-medium", filter === k ? "bg-ink text-card" : "text-muted hover:text-ink")}>{label}</button>
            ))}
          </div>
          <Button variant="ghost" onClick={() => setShowExpected(!showExpected)} title="Vis eller skjul beholdningen systemet forventer">
            {showExpected ? <EyeOff className="size-4" /> : <Eye className="size-4" />} {showExpected ? "Skjul" : "Vis"} forventet
          </Button>
        </div>

        {groups.map(([cat, ls]) => (
          <Card key={cat} className="p-0">
            <p className="border-b border-line px-4 py-2 text-[12px] font-semibold tracking-wide text-muted uppercase">{cat}</p>
            <ul className="divide-y divide-line">
              {ls.map((l) => {
                const isSaved = saved[l.id] !== null;
                return (
                  <li key={l.id} className="flex items-center gap-3 px-4 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-ink">{l.name}</p>
                      <p className="text-[12px] text-muted">
                        {[l.shelf, l.order_unit_factor !== 1 ? `1 ${l.order_unit_name} = ${formatQty(l.order_unit_factor)} ${l.base_unit}` : null, showExpected ? `forventet ${formatQty(l.current)} ${l.base_unit}` : null]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    <div className="relative w-32 shrink-0">
                      <input
                        inputMode="decimal"
                        enterKeyHint="next"
                        aria-label={`Antall ${l.name}`}
                        className={cn(inputClass, "h-11 pr-12 text-right text-base tabular", errors[l.id] && "border-crit-fg", isSaved && !errors[l.id] && "border-ok-fg/50 bg-ok-bg/30")}
                        value={values[l.id] ?? ""}
                        onChange={(e) => setValues({ ...values, [l.id]: e.target.value })}
                        onBlur={() => commit(l)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            (e.target as HTMLInputElement).blur();
                            const inputs = [...document.querySelectorAll<HTMLInputElement>("input[inputmode=decimal]")];
                            inputs[inputs.indexOf(e.target as HTMLInputElement) + 1]?.focus();
                          }
                        }}
                        placeholder="–"
                      />
                      <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[12px] text-muted">
                        {saving[l.id] ? <Loader2 className="size-3.5 animate-spin" /> : l.base_unit}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>
        ))}
        {visible.length === 0 && <p className="py-6 text-center text-sm text-muted">Ingen varer her.</p>}
        <p className="text-[12px] text-muted">Antall lagres når du går til neste felt. Tomt felt = ikke talt, og varen blir ikke endret.</p>
      </div>

      <Modal open={confirm === "finish"} onClose={() => setConfirm(null)} title="Fullføre tellingen?">
        <div className="space-y-4">
          <p className="text-sm text-muted">
            {countedN} av {lines.length} varer er talt. {lines.length - countedN > 0 && `${lines.length - countedN} varer uten antall blir ikke endret. `}
            {deviations.length === 0 ? "Ingen avvik mot systemet." : `${deviations.length} varer får justering.`}
          </p>
          {deviations.length > 0 && (
            <div className="max-h-64 overflow-y-auto rounded-xl border border-line">
              <table className="w-full text-[13px]">
                <thead>
                  <tr className="border-b border-line text-left text-[12px] text-muted">
                    <th className="px-3 py-1.5 font-medium">Vare</th>
                    <th className="px-3 py-1.5 text-right font-medium">System</th>
                    <th className="px-3 py-1.5 text-right font-medium">Talt</th>
                    <th className="px-3 py-1.5 text-right font-medium">Avvik</th>
                  </tr>
                </thead>
                <tbody>
                  {deviations.map((d) => (
                    <tr key={d.id} className="border-b border-line last:border-0">
                      <td className="px-3 py-1.5 text-ink">{d.name}</td>
                      <td className="px-3 py-1.5 text-right tabular text-muted">{formatQty(d.current)}</td>
                      <td className="px-3 py-1.5 text-right tabular">{formatQty(saved[d.id])}</td>
                      <td className={cn("px-3 py-1.5 text-right font-medium tabular", d.diff > 0 ? "text-ok-fg" : "text-crit-fg")}>{d.diff > 0 ? "+" : "−"}{formatQty(Math.abs(d.diff))} {d.base_unit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {deviations.length > 0 && <p className="text-[13px] text-muted">Verdi av avvikene: <span className={cn("font-medium", valueDiff < 0 ? "text-crit-fg" : "text-ink")}>{formatKr(Math.round(valueDiff))}</span> (eks. mva).</p>}
          <div className="flex justify-end gap-2">
            <Button onClick={() => setConfirm(null)}>Avbryt</Button>
            <Button
              variant="primary"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const r = await finishCount(count.id);
                  toast(r.message ?? "", r.ok ? "ok" : "error");
                  setConfirm(null);
                  router.refresh();
                })
              }
            >
              {pending && <Loader2 className="size-4 animate-spin" />} Fullfør og juster
            </Button>
          </div>
        </div>
      </Modal>

      <Modal open={confirm === "discard"} onClose={() => setConfirm(null)} title="Forkaste tellingen?">
        <p className="text-sm text-muted">Antallene som er ført opp slettes ikke, men beholdningen blir ikke endret. Du kan starte en ny telling etterpå.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={() => setConfirm(null)}>Avbryt</Button>
          <Button
            variant="primary"
            className="bg-crit-fg hover:bg-crit-fg/90"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await discardCount(count.id);
                toast(r.message ?? "", r.ok ? "ok" : "error");
                router.push("/lager/telling");
              })
            }
          >
            Forkast
          </Button>
        </div>
      </Modal>
    </>
  );
}

function CountResult({ crumbs, count, lines }: { crumbs: string[]; count: Count; lines: Line[] }) {
  const [onlyDev, setOnlyDev] = useState(true);
  const counted = lines.filter((l) => l.counted !== null);
  const rows = counted
    .map((l) => ({ ...l, diff: l.expected === null ? 0 : (l.counted as number) - l.expected }))
    .filter((l) => !onlyDev || l.diff !== 0);
  const devs = counted.filter((l) => l.expected !== null && l.counted !== l.expected);
  const valueDiff = devs.reduce((s, l) => s + (l.unit_cost !== null ? ((l.counted as number) - (l.expected as number)) * l.unit_cost : 0), 0);
  const done = count.status === "fullfort";

  return (
    <>
      <PageHeader crumbs={crumbs} actions={<><Link href="/lager/telling" className={buttonClass("ghost")}><ArrowLeft className="size-4" /> Alle tellinger</Link><PrintButton /></>} />
      <div className="mx-auto w-full max-w-3xl space-y-4 p-4 sm:p-6 lg:p-8">
        <div className="hidden print:block">
          <h1 className="text-xl font-semibold">{count.title ?? "Varetelling"}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Badge tone={done ? "ok" : "off"}>{done ? "Fullført" : "Forkastet"}</Badge>
          <span className="text-sm text-muted">
            Startet {ikDateTime(count.created_at)} av {count.created_by}
            {done && count.finished_at && ` · fullført ${ikDateTime(count.finished_at)}${count.finished_by ? ` av ${count.finished_by}` : ""}`}
          </span>
        </div>
        {done && (
          <div className="grid gap-3 sm:grid-cols-3">
            <Card className="p-4"><p className="text-[13px] text-muted">Talt</p><p className="text-2xl font-semibold tabular">{counted.length} <span className="text-sm font-normal text-muted">av {lines.length}</span></p></Card>
            <Card className="p-4"><p className="text-[13px] text-muted">Avvik</p><p className="text-2xl font-semibold tabular">{devs.length}</p></Card>
            <Card className="p-4"><p className="text-[13px] text-muted">Verdi av avvik</p><p className={cn("text-2xl font-semibold tabular", valueDiff < 0 && "text-crit-fg")}>{formatKr(Math.round(valueDiff))}</p></Card>
          </div>
        )}
        <label className="flex items-center gap-2 text-sm text-muted" data-print-hide>
          <input type="checkbox" checked={onlyDev} onChange={(e) => setOnlyDev(e.target.checked)} className="accent-[var(--accent)]" /> Bare avvik
        </label>
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="border-b border-line text-left text-[12px] text-muted">
                <th className="px-4 py-2 font-medium">Vare</th>
                <th className="px-3 py-2 text-right font-medium">System</th>
                <th className="px-3 py-2 text-right font-medium">Talt</th>
                <th className="px-3 py-2 text-right font-medium">Avvik</th>
                <th className="hidden px-4 py-2 text-right font-medium sm:table-cell">Verdi</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((l) => (
                <tr key={l.id} className="border-b border-line last:border-0">
                  <td className="px-4 py-2">
                    <span className="text-ink">{l.name}</span>
                    {l.counted_by && <span className="block text-[11px] text-muted">talt av {l.counted_by}</span>}
                  </td>
                  <td className="px-3 py-2 text-right tabular text-muted">{l.expected === null ? "–" : formatQty(l.expected)}</td>
                  <td className="px-3 py-2 text-right tabular">{formatQty(l.counted)} {l.base_unit}</td>
                  <td className={cn("px-3 py-2 text-right font-medium tabular", l.diff > 0 ? "text-ok-fg" : l.diff < 0 ? "text-crit-fg" : "text-muted")}>
                    {l.diff === 0 ? "0" : `${l.diff > 0 ? "+" : "−"}${formatQty(Math.abs(l.diff))}`}
                  </td>
                  <td className="hidden px-4 py-2 text-right tabular text-muted sm:table-cell">{l.unit_cost !== null && l.diff !== 0 ? formatKr(Math.round(l.diff * l.unit_cost)) : "–"}</td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={5} className="px-4 py-6 text-center text-sm text-muted">{onlyDev ? "Ingen avvik." : "Ingenting ble talt."}</td></tr>}
            </tbody>
          </table>
        </Card>
      </div>
    </>
  );
}
