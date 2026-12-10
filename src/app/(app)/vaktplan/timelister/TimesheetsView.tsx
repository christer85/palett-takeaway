"use client";

import { useMemo, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AlertTriangle, CheckCheck, ClipboardList, Download, Loader2, Send, XCircle } from "lucide-react";
import type { StaffContext } from "@/lib/data/staff";
import type { buildPayroll } from "@/lib/payroll";
import { addDays, formatKr } from "@/lib/format";
import { shortDay } from "@/lib/period";
import { formatHM, minutes, osloDate, osloIso, osloTime } from "@/lib/time";
import { PageHeader } from "@/components/shell/PageHeader";
import { Badge, type Tone } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { TimeSelect } from "@/components/forms/TimeSelect";
import { ExtrasPanel, type Extra } from "./ExtrasPanel";
import { approveEntries, exportPayrollCsv, resolveEntry, sendToTripletex, updateEntry } from "./actions";
import { formatDistance } from "@/lib/geo";

type Entry = {
  id: string; employee_id: string; shift_id: string | null; punch_id: string | null; department_id: string | null; staff_role_id: string | null;
  work_date: string; planned_start: string | null; planned_end: string | null; punched_in: string | null; punched_out: string | null;
  unpaid_break_minutes: number; paid_minutes: number; status: "pending" | "approved" | "transferred"; note: string | null; approved_at: string | null;
  actual_in: string | null; actual_out: string | null; flags: string[];
};
type Punch = { id: string; employee_id: string; shift_id: string | null; punched_in_at: string; punched_out_at: string | null; break_minutes: number; status: string; in_geo: string | null; in_distance_m: number | null; in_accuracy_m: number | null; out_geo: string | null; out_distance_m: number | null; out_accuracy_m: number | null };
type Export = { id: string; period_from: string; period_to: string; kind: string; status: string; line_count: number; total_minutes: number; error: string | null; created_at: string };
type Tab = "timer" | "stemplinger" | "lonn" | "rapporter";
type StatusFilter = "all" | "deviation" | "pending" | "approved" | "transferred";

const STATUS: Record<Entry["status"], { label: string; tone: Tone }> = {
  pending: { label: "Venter", tone: "warn" },
  approved: { label: "Godkjent", tone: "ok" },
  transferred: { label: "Overført", tone: "off" },
};

/** Merker som må avklares av leder før raden kan godkjennes (settes av generate_timesheets). */
function flagText(e: Entry): string | null {
  const f = e.flags ?? [];
  if (f.includes("uavklart")) return "Uavklart – glemte å stemple ut";
  const parts: string[] = [];
  if (f.includes("mangler_ut")) parts.push(`Mangler utstempling – foreslått ${e.planned_end ? osloTime(e.planned_end) : "?"}`);
  if (f.includes("tidlig_inn") && e.actual_in && e.planned_start) parts.push(`Inn ${osloTime(e.actual_in)}, ${minutes(e.actual_in, e.planned_start)} min før vaktstart`);
  if (f.includes("sen_ut") && e.actual_out && e.planned_end) parts.push(`Ut ${osloTime(e.actual_out)}, ${minutes(e.planned_end, e.actual_out)} min etter vaktslutt`);
  return parts.length ? parts.join(" · ") : null;
}
const needsReview = (e: Entry) => e.status === "pending" && (e.flags ?? []).length > 0;

/** Avvik: merker som må avklares, mangler stempling, eller mer enn 15 min forskjell fra planen */
function deviation(e: Entry): string | null {
  const flagged = flagText(e);
  if (flagged) return flagged;
  if (!e.punched_in) return "Mangler stempling";
  if (!e.punched_out) return "Stemplet inn nå";
  if (e.planned_start && Math.abs(minutes(e.planned_start, e.punched_in)) > 15) return minutes(e.planned_start, e.punched_in) > 0 ? "Kom senere enn planlagt" : "Kom tidligere enn planlagt";
  if (e.planned_end && Math.abs(minutes(e.planned_end, e.punched_out)) > 15) return minutes(e.planned_end, e.punched_out) > 0 ? "Gikk senere enn planlagt" : "Gikk tidligere enn planlagt";
  if (!e.planned_start) return "Uten planlagt vakt";
  return null;
}

export function TimesheetsView(props: {
  crumbs: string[];
  ctx: StaffContext;
  from: string;
  to: string;
  departmentId: string | null;
  tab: Tab;
  entries: Entry[];
  punches: Punch[];
  exports: Export[];
  payroll: Awaited<ReturnType<typeof buildPayroll>> | null;
  extras: Extra[];
  presets: { label: string; from: string; to: string }[];
}) {
  const { ctx, from, to, departmentId, tab, entries } = props;
  const router = useRouter();
  const pathname = usePathname();
  const [pending, start] = useTransition();
  const [status, setStatus] = useState<StatusFilter>("all");
  const [employee, setEmployee] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<Entry | null>(null);

  const emp = (id: string) => ctx.employees.find((e) => e.id === id);
  const role = (id: string | null) => ctx.roles.find((r) => r.id === id)?.name ?? "–";
  const deps = ctx.departments.filter((d) => ctx.managedDepartments.includes(d.id));

  const go = (p: Record<string, string | null>) => {
    const sp = new URLSearchParams({ fra: from, til: to, ...(departmentId ? { avdeling: departmentId } : {}), ...(tab !== "timer" ? { fane: tab } : {}) });
    for (const [k, v] of Object.entries(p)) if (v) sp.set(k, v); else sp.delete(k);
    start(() => router.replace(`${pathname}?${sp}`));
  };

  const rows = useMemo(
    () =>
      entries
        .filter((e) => !employee || e.employee_id === employee)
        .filter((e) => (status === "all" ? true : status === "deviation" ? !!deviation(e) && e.status === "pending" : e.status === status))
        .sort((a, b) => Number(!!deviation(b) && b.status === "pending") - Number(!!deviation(a) && a.status === "pending") || a.work_date.localeCompare(b.work_date)),
    [entries, employee, status],
  );
  const approvable = rows.filter((e) => e.status === "pending" && e.punched_out && !needsReview(e));
  const counts = {
    deviation: entries.filter((e) => deviation(e) && e.status === "pending").length,
    pending: entries.filter((e) => e.status === "pending").length,
    approved: entries.filter((e) => e.status === "approved").length,
    transferred: entries.filter((e) => e.status === "transferred").length,
  };

  const run = (fn: () => Promise<{ ok: boolean; message?: string }>) =>
    start(async () => {
      const r = await fn();
      toast(r.message ?? "", r.ok ? "ok" : "error");
      setSelected(new Set());
      router.refresh();
    });

  const selectClass = cn(inputClass.replace("w-full", "w-auto"), "h-9 pr-8 text-[13px]");

  return (
    <>
      <PageHeader
        crumbs={props.crumbs}
        actions={
          tab === "timer" && (
            <Button variant="primary" disabled={pending || selected.size === 0} onClick={() => run(() => approveEntries([...selected]))}>
              <CheckCheck className="size-4" /> Godkjenn valgte{selected.size ? ` (${selected.size})` : ""}
            </Button>
          )
        }
      />
      <div className={cn("space-y-4 p-4 sm:p-6 lg:p-8", pending && "opacity-70")}>
        {/* Faner */}
        <div role="tablist" className="flex w-fit gap-1 rounded-2xl border border-line bg-card p-1">
          {(
            [
              ["timer", "Timelister"],
              ["stemplinger", "Stemplinger"],
              ["lonn", "Lønn"],
              ["rapporter", "Rapporter"],
            ] as const
          ).map(([k, l]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => go({ fane: k === "timer" ? null : k })} className={cn("h-9 rounded-xl px-3.5 text-sm", tab === k ? "bg-accent text-accent-text" : "text-muted hover:text-ink")}>
              {l}
            </button>
          ))}
        </div>

        {/* Filter: periode, avdeling, ansatt, status */}
        <div className="flex flex-wrap items-center gap-2">
          <input type="date" aria-label="Fra" className={selectClass} value={from} onChange={(e) => e.target.value && go({ fra: e.target.value })} />
          <span className="text-muted">–</span>
          <input type="date" aria-label="Til" className={selectClass} value={to} onChange={(e) => e.target.value && go({ til: e.target.value })} />
          {props.presets.map((p) => (
            <button key={p.label} onClick={() => go({ fra: p.from, til: addDays(p.to, -1) })} className={cn("h-8 rounded-full border px-3 text-[13px]", p.from === from ? "border-accent bg-ok-bg text-ok-fg" : "border-line bg-card text-muted hover:text-ink")}>
              {p.label}
            </button>
          ))}
          <select aria-label="Avdeling" className={selectClass} value={departmentId ?? ""} onChange={(e) => go({ avdeling: e.target.value || null })}>
            <option value="">Alle avdelinger</option>
            {deps.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          {tab === "timer" && (
            <>
              <select aria-label="Ansatt" className={selectClass} value={employee} onChange={(e) => setEmployee(e.target.value)}>
                <option value="">Alle ansatte</option>
                {ctx.employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
              <div className="flex rounded-xl border border-line bg-card p-0.5">
                {(
                  [
                    ["all", "Alle", entries.length],
                    ["deviation", "Avvik", counts.deviation],
                    ["pending", "Venter", counts.pending],
                    ["approved", "Godkjent", counts.approved],
                    ["transferred", "Overført", counts.transferred],
                  ] as const
                ).map(([k, l, n]) => (
                  <button key={k} onClick={() => setStatus(k)} aria-pressed={status === k} className={cn("h-8 rounded-[10px] px-2.5 text-[13px]", status === k ? "bg-accent text-accent-text" : "text-muted hover:text-ink")}>
                    {l} <span className="tabular opacity-80">{n}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {tab === "timer" && (
          <Card className="overflow-hidden p-0">
            {rows.length === 0 ? (
              <EmptyState icon={ClipboardList} title="Ingen timelister" text="Timelister lages automatisk fra stemplinger." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-[13px] whitespace-nowrap">
                  <thead className="border-b border-line bg-card-muted text-left text-muted">
                    <tr>
                      <th className="w-10 px-4 py-3">
                        <input
                          type="checkbox"
                          aria-label="Velg alle som kan godkjennes"
                          checked={approvable.length > 0 && approvable.every((e) => selected.has(e.id))}
                          onChange={(e) => setSelected(e.target.checked ? new Set(approvable.map((x) => x.id)) : new Set())}
                          className="accent-[var(--accent)]"
                        />
                      </th>
                      {["Dato", "Ansatt", "Funksjon", "Planlagt", "Stemplet", "Tid", "Betalte timer", "Ubetalt pause", "Status"].map((h) => (
                        <th key={h} className="px-3 py-3 font-medium">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {rows.map((e) => {
                      const dev = e.status === "pending" ? deviation(e) : null;
                      const gross = e.punched_in && e.punched_out ? minutes(e.punched_in, e.punched_out) : null;
                      return (
                        <tr key={e.id} className={cn("cursor-pointer hover:bg-card-muted", dev && "bg-warn-bg/30")} onClick={() => e.status !== "transferred" && setEditing(e)}>
                          <td className="px-4 py-2.5" onClick={(ev) => ev.stopPropagation()}>
                            <input
                              type="checkbox"
                              disabled={e.status !== "pending" || !e.punched_out || needsReview(e)}
                              checked={selected.has(e.id)}
                              onChange={(ev) => setSelected((s) => { const n = new Set(s); if (ev.target.checked) n.add(e.id); else n.delete(e.id); return n; })}
                              aria-label={`Velg ${emp(e.employee_id)?.name} ${e.work_date}`}
                              className="accent-[var(--accent)]"
                            />
                          </td>
                          <td className="px-3 py-2.5 capitalize">{shortDay(e.work_date)}</td>
                          <td className="px-3 py-2.5 font-medium text-ink">{emp(e.employee_id)?.name}</td>
                          <td className="px-3 py-2.5 text-muted">{role(e.staff_role_id)}</td>
                          <td className="px-3 py-2.5 tabular">{e.planned_start ? `${osloTime(e.planned_start)}–${osloTime(e.planned_end!)}` : "–"}</td>
                          <td className="px-3 py-2.5 tabular">
                            {e.actual_in || e.punched_in
                              ? `${osloTime((e.actual_in ?? e.punched_in)!)}–${e.actual_out ?? (e.flags?.length ? null : e.punched_out) ? osloTime((e.actual_out ?? e.punched_out)!) : "…"}`
                              : "–"}
                            {e.punched_in && e.actual_in && (e.punched_in !== e.actual_in || (e.punched_out && e.actual_out && e.punched_out !== e.actual_out)) && (
                              <span className="ml-1.5 text-[11px] text-muted">→ teller {osloTime(e.punched_in)}–{e.punched_out ? osloTime(e.punched_out) : "?"}</span>
                            )}
                            {dev && <span className="ml-2 inline-flex items-center gap-1 text-warn-fg"><AlertTriangle className="size-3.5" />{dev}</span>}
                            {needsReview(e) && <ReviewButtons e={e} onEdit={() => setEditing(e)} />}
                          </td>
                          <td className="px-3 py-2.5 tabular">{gross !== null ? formatHM(gross) : "–"}</td>
                          <td className="px-3 py-2.5 font-medium text-ink tabular">{e.flags?.includes("uavklart") ? <Badge tone="warn">Uavklart</Badge> : formatHM(e.paid_minutes)}</td>
                          <td className="px-3 py-2.5 tabular">{e.unpaid_break_minutes ? `${e.unpaid_break_minutes} min` : "–"}</td>
                          <td className="px-3 py-2.5"><Badge tone={STATUS[e.status].tone}>{STATUS[e.status].label}</Badge></td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-line bg-card-muted font-semibold text-ink">
                      <td colSpan={7} className="px-4 py-3">Sum</td>
                      <td className="px-3 py-3 tabular">{formatHM(rows.reduce((n, e) => n + e.paid_minutes, 0))}</td>
                      <td colSpan={2} />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </Card>
        )}

        {tab === "stemplinger" && (
          <Card className="overflow-hidden p-0">
            {props.punches.length === 0 ? (
              <EmptyState icon={ClipboardList} title="Ingen stemplinger" text="Stemplinger fra ansatte vises her." />
            ) : (
              <table className="w-full text-[13px]">
                <thead className="border-b border-line bg-card-muted text-left text-muted">
                  <tr>{["Dato", "Ansatt", "Inn", "Ut", "Tid", "Vakt", "Posisjon"].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {props.punches.map((p) => (
                    <tr key={p.id} className={cn(!p.punched_out_at && "bg-ok-bg/30")}>
                      <td className="px-4 py-2.5 capitalize">{shortDay(osloDate(p.punched_in_at))}</td>
                      <td className="px-4 py-2.5 font-medium text-ink">{emp(p.employee_id)?.name}</td>
                      <td className="px-4 py-2.5 tabular">{osloTime(p.punched_in_at)}</td>
                      <td className="px-4 py-2.5 tabular">{p.punched_out_at ? osloTime(p.punched_out_at) : <Badge tone="ok">Inne nå</Badge>}</td>
                      <td className="px-4 py-2.5 tabular">{p.punched_out_at ? formatHM(minutes(p.punched_in_at, p.punched_out_at)) : "–"}</td>
                      <td className="px-4 py-2.5 text-muted">{p.shift_id ? "Planlagt" : "Uten vakt"}</td>
                      <td className="px-4 py-2.5"><GeoBadges p={p} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        )}

        {tab === "lonn" && <ExtrasPanel extras={props.extras} names={Object.fromEntries(ctx.employees.map((e) => [e.id, e.name]))} />}
        {tab === "lonn" && props.payroll && <PayrollPanel payroll={props.payroll} exports={props.exports} from={from} to={to} departmentId={departmentId} tripletexStatus={ctx.settings.tripletex_status} />}

        {tab === "rapporter" && <Reports entries={entries} ctx={ctx} />}
      </div>

      {editing && <EditEntry entry={editing} name={emp(editing.employee_id)?.name ?? ""} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); router.refresh(); }} />}
    </>
  );
}

function EditEntry({ entry, name, onClose, onSaved }: { entry: Entry; name: string; onClose: () => void; onSaved: () => void }) {
  const [inT, setIn] = useState(entry.punched_in ? osloTime(entry.punched_in) : entry.planned_start ? osloTime(entry.planned_start) : "10:00");
  const [outT, setOut] = useState(entry.punched_out ? osloTime(entry.punched_out) : entry.planned_end ? osloTime(entry.planned_end) : "16:00");
  const [brk, setBrk] = useState(entry.unpaid_break_minutes);
  const [note, setNote] = useState(entry.note ?? "");
  const [pending, start] = useTransition();
  const inIso = osloIso(entry.work_date, inT);
  let outIso = osloIso(entry.work_date, outT);
  if (outIso <= inIso) outIso = osloIso(addDays(entry.work_date, 1), outT);
  const gross = minutes(inIso, outIso);

  return (
    <Modal open onClose={onClose} title={`Rett timeliste · ${name}`}>
      <p className="text-sm text-muted capitalize">
        {shortDay(entry.work_date)} · planlagt {entry.planned_start ? `${osloTime(entry.planned_start)}–${osloTime(entry.planned_end!)}` : "ingen vakt"}
      </p>
      <div className="mt-4 flex flex-wrap items-end gap-2">
        <TimeSelect value={inT} onChange={setIn} label="Inn" />
        <span className="pb-2 text-muted">–</span>
        <TimeSelect value={outT} onChange={setOut} label="Ut" />
        <label className="text-sm">
          <span className="mb-1 block text-muted">Ubetalt pause</span>
          <select className={cn(inputClass, "w-28")} value={brk} onChange={(e) => setBrk(Number(e.target.value))}>
            {[0, 15, 30, 45, 60].map((m) => <option key={m} value={m}>{m} min</option>)}
          </select>
        </label>
      </div>
      <p className="mt-2 text-[13px] text-muted">{formatHM(gross)} totalt · {formatHM(Math.max(0, gross - brk))} betalt</p>
      <input className={cn(inputClass, "mt-3")} placeholder="Kommentar, f.eks. «Glemte å stemple ut»" value={note} onChange={(e) => setNote(e.target.value)} aria-label="Kommentar" />
      <div className="mt-5 flex justify-end gap-2">
        <Button onClick={onClose}>Avbryt</Button>
        <Button variant="primary" disabled={pending} onClick={() => start(async () => { const r = await updateEntry(entry.id, { punched_in: inIso, punched_out: outIso, unpaid_break_minutes: brk, note }); toast(r.message ?? "", r.ok ? "ok" : "error"); if (r.ok) onSaved(); })}>
          Lagre
        </Button>
      </div>
    </Modal>
  );
}

function PayrollPanel({ payroll, exports, from, to, departmentId, tripletexStatus }: { payroll: Awaited<ReturnType<typeof buildPayroll>>; exports: Export[]; from: string; to: string; departmentId: string | null; tripletexStatus: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [mark, setMark] = useState(true);
  const [problems, setProblems] = useState<string[]>([]);
  const nextDay = addDays(to, 1);
  const total = payroll.summary.reduce((n, s) => n + s.amountOre, 0);

  const doCsv = () =>
    start(async () => {
      const r = await exportPayrollCsv(from, nextDay, departmentId, mark);
      setProblems(r.problems ?? []);
      toast(r.message ?? "", r.ok ? "ok" : "error");
      if (r.ok && r.csv) {
        const url = URL.createObjectURL(new Blob([r.csv], { type: "text/csv;charset=utf-8" }));
        const a = Object.assign(document.createElement("a"), { href: url, download: r.filename });
        a.click();
        URL.revokeObjectURL(url);
        router.refresh();
      }
    });
  const doSend = () =>
    start(async () => {
      const r = await sendToTripletex(from, nextDay, departmentId);
      setProblems(r.problems ?? []);
      toast(r.message ?? "", r.ok ? "ok" : "error");
      router.refresh();
    });

  const shown = [...new Set([...payroll.problems, ...problems])];

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>Lønnseksport til Tripletex</CardTitle>
            <p className="mt-1 text-sm text-muted">Godkjente timer som ikke er overført, fordelt på lønnsarter. Én linje per ansatt, lønnsart og dag.</p>
          </div>
          <Badge tone={tripletexStatus === "connected" ? "ok" : "off"}>Tripletex: {tripletexStatus === "connected" ? "Tilkoblet" : "Ikke tilkoblet"}</Badge>
        </div>
        {shown.length > 0 && (
          <div className="mt-4 rounded-xl bg-crit-bg p-4 text-sm text-crit-fg" role="alert">
            <p className="flex items-center gap-1.5 font-semibold"><XCircle className="size-4" /> Eksporten stopper til dette er rettet:</p>
            <ul className="mt-1.5 list-disc pl-6">{shown.map((p) => <li key={p}>{p}</li>)}</ul>
          </div>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button variant="primary" disabled={pending || payroll.problems.length > 0 || !payroll.lines.length} onClick={doCsv}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />} Last ned CSV (Excel)
          </Button>
          <Button disabled={pending || payroll.problems.length > 0 || !payroll.lines.length} onClick={doSend}>
            <Send className="size-4" /> Send til Tripletex
          </Button>
          <label className="ml-1 flex items-center gap-2 text-[13px] text-muted">
            <input type="checkbox" checked={mark} onChange={(e) => setMark(e.target.checked)} className="accent-[var(--accent)]" />
            Merk timene som overført etter nedlasting
          </label>
        </div>
      </Card>

      <Card className="overflow-hidden p-0">
        <div className="flex items-baseline justify-between px-6 pt-5 pb-3">
          <CardTitle>Oppsummering per ansatt</CardTitle>
          <span className="text-sm text-muted">{payroll.lines.length} linjer · {formatKr(total)}</span>
        </div>
        {payroll.summary.length === 0 ? (
          <EmptyState icon={ClipboardList} title="Ingenting å eksportere" text="Godkjenn timelister i perioden først." />
        ) : (
          <table className="w-full text-[13px]">
            <thead className="border-y border-line bg-card-muted text-left text-muted">
              <tr><th className="px-6 py-2.5 font-medium">Ansattnr.</th><th className="px-3 py-2.5 font-medium">Navn</th><th className="px-3 py-2.5 text-right font-medium">Timer</th><th className="px-6 py-2.5 text-right font-medium">Beløp</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {payroll.summary.map((s) => (
                <tr key={s.tripletexNo + s.name}>
                  <td className="px-6 py-2.5 tabular">{s.tripletexNo || "–"}</td>
                  <td className="px-3 py-2.5 text-ink">{s.name}</td>
                  <td className="px-3 py-2.5 text-right tabular">{formatHM(s.minutes)}</td>
                  <td className="px-6 py-2.5 text-right font-medium tabular">{formatKr(s.amountOre)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Card className="p-0">
        <div className="px-6 pt-5 pb-3"><CardTitle>Logg</CardTitle></div>
        {exports.length === 0 ? (
          <p className="px-6 pb-5 text-sm text-muted">Ingen eksporter ennå.</p>
        ) : (
          <ul className="divide-y divide-line border-t border-line text-[13px]">
            {exports.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center gap-3 px-6 py-2.5">
                <Badge tone={x.status === "done" ? "ok" : x.status === "failed" ? "crit" : "warn"}>{x.status === "done" ? "Fullført" : x.status === "failed" ? "Feilet" : "Sender"}</Badge>
                <span className="text-ink">{x.kind === "csv" ? "CSV" : "Tripletex"} · {shortDay(x.period_from)} – {shortDay(addDays(x.period_to, -1))}</span>
                <span className="text-muted">{x.line_count} linjer</span>
                {x.error && <span className="text-crit-fg">{x.error}</span>}
                <span className="ml-auto text-muted tabular">{new Date(x.created_at).toLocaleString("nb-NO", { timeZone: "Europe/Oslo", dateStyle: "short", timeStyle: "short" })}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function Reports({ entries, ctx }: { entries: Entry[]; ctx: StaffContext }) {
  const rows = ctx.employees
    .map((e) => {
      const mine = entries.filter((x) => x.employee_id === e.id);
      const planned = mine.reduce((n, x) => n + (x.planned_start && x.planned_end ? minutes(x.planned_start, x.planned_end) : 0), 0);
      const paid = mine.reduce((n, x) => n + x.paid_minutes, 0);
      const approved = mine.filter((x) => x.status !== "pending").reduce((n, x) => n + x.paid_minutes, 0);
      const wage = e.contract?.hourly_wage_ore ?? 0;
      return { e, planned, paid, approved, cost: Math.round((paid / 60) * wage), shifts: mine.length };
    })
    .filter((r) => r.shifts > 0);
  return (
    <Card className="overflow-hidden p-0">
      <div className="px-6 pt-5 pb-3"><CardTitle>Timer per ansatt</CardTitle></div>
      <table className="w-full text-[13px]">
        <thead className="border-y border-line bg-card-muted text-left text-muted">
          <tr>{["Ansatt", "Vakter", "Planlagt", "Betalt", "Godkjent", "Estimert lønn"].map((h, i) => <th key={h} className={cn("px-4 py-2.5 font-medium", i > 0 && "text-right")}>{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r) => (
            <tr key={r.e.id}>
              <td className="px-4 py-2.5 font-medium text-ink">{r.e.name}</td>
              <td className="px-4 py-2.5 text-right tabular">{r.shifts}</td>
              <td className="px-4 py-2.5 text-right tabular">{formatHM(r.planned)}</td>
              <td className="px-4 py-2.5 text-right tabular">{formatHM(r.paid)}</td>
              <td className="px-4 py-2.5 text-right tabular">{formatHM(r.approved)}</td>
              <td className="px-4 py-2.5 text-right tabular">{formatKr(r.cost)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

function GeoBadge({ label, geo, distance, accuracy }: { label: string; geo: string | null; distance: number | null; accuracy: number | null }) {
  if (!geo) return null;
  const title = accuracy !== null ? `Nøyaktighet ca. ${accuracy} m` : undefined;
  if (geo === "ok") return <span title={title}><Badge tone="ok">{label} i butikken</Badge></span>;
  if (geo === "utenfor") return <span title={title}><Badge tone="warn">{label} {formatDistance(distance)} unna</Badge></span>;
  return <Badge tone="off">{label} uten posisjon</Badge>;
}

function GeoBadges({ p }: { p: Punch }) {
  if (!p.in_geo && !p.out_geo) return <span className="text-muted">–</span>;
  return (
    <div className="flex flex-wrap gap-1">
      <GeoBadge label="Inn" geo={p.in_geo} distance={p.in_distance_m} accuracy={p.in_accuracy_m} />
      <GeoBadge label="Ut" geo={p.out_geo} distance={p.out_distance_m} accuracy={p.out_accuracy_m} />
    </div>
  );
}

/** Valg for merkede rader. Klikk stopper her, så raden ikke åpnes. */
function ReviewButtons({ e, onEdit }: { e: Entry; onEdit: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const f = e.flags ?? [];
  const act = (a: "faktisk" | "vakttid" | "bekreft") =>
    start(async () => {
      const r = await resolveEntry(e.id, a);
      toast(r.message ?? "", r.ok ? "ok" : "error");
      if (r.ok) router.refresh();
    });
  const btn = "h-7 rounded-lg border border-line bg-card px-2 text-[12px] font-medium text-ink hover:bg-card-muted disabled:opacity-50";
  return (
    <span className="mt-1.5 flex flex-wrap gap-1.5" onClick={(ev) => ev.stopPropagation()}>
      {f.includes("uavklart") ? (
        <button type="button" className={btn} onClick={onEdit}>Legg inn tid</button>
      ) : (
        <>
          {f.includes("mangler_ut") && !f.includes("tidlig_inn") && !f.includes("sen_ut") && (
            <button type="button" className={btn} disabled={pending} onClick={() => act("bekreft")}>Bekreft {e.planned_end ? osloTime(e.planned_end) : ""}</button>
          )}
          {(f.includes("tidlig_inn") || f.includes("sen_ut")) && (
            <>
              <button type="button" className={btn} disabled={pending} onClick={() => act("faktisk")}>Godkjenn ekstra tid</button>
              <button type="button" className={btn} disabled={pending} onClick={() => act("vakttid")}>Bruk vakttid</button>
            </>
          )}
          <button type="button" className={btn} onClick={onEdit}>Rett tid</button>
        </>
      )}
      {pending && <Loader2 className="size-4 animate-spin text-muted" />}
    </span>
  );
}
