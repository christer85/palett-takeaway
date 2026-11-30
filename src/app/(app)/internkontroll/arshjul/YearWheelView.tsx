"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Loader2, Pencil, Plus, Settings2, SkipForward, Trash2, Undo2 } from "lucide-react";
import { CATEGORY, ikDate, ikDateTime, type IkCategory } from "@/lib/ik";
import { addDays } from "@/lib/format";
import { mondayOf } from "@/lib/period";
import type { IkContext } from "@/lib/data/ik";
import type { Database } from "@/lib/supabase/database.types";
import { PageHeader } from "@/components/shell/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonClass } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { Sheet } from "@/components/ui/Sheet";
import { Switch } from "@/components/ui/Switch";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { archiveActivity, saveActivity, setOccurrence } from "./actions";

type Freq = Database["public"]["Enums"]["ik_frequency"];
type Activity = { id: string; title: string; description: string | null; category: IkCategory; frequency: Freq; interval_count: number; start_date: string; end_date: string | null; responsible_id: string | null; remind_days_before: number; is_active: boolean };
type Occ = { id: string; activity_id: string; due_date: string; status: "planlagt" | "utfort" | "hoppet_over"; done_at: string | null; done_by: string | null; comment: string | null };

const FREQ: Record<Freq, string> = { daglig: "dag", ukentlig: "uke", manedlig: "måned", kvartalsvis: "kvartal", halvarlig: "halvår", arlig: "år" };
const freqText = (f: Freq, n: number) => (n === 1 ? `Hver ${FREQ[f]}` : `Hver ${n}. ${FREQ[f]}`);
const MONTH = (m: string) => new Intl.DateTimeFormat("nb-NO", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}-15T12:00:00Z`));
const shiftMonth = (m: string, d: number) => {
  const [y, mm] = m.split("-").map(Number);
  const t = new Date(Date.UTC(y, mm - 1 + d, 1));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}`;
};
const DOW = ["Man", "Tir", "Ons", "Tor", "Fre", "Lør", "Søn"];

export function YearWheelView(props: {
  crumbs: string[]; isManager: boolean; myEmployeeId: string | null; employees: IkContext["employees"];
  month: string; today: string; activities: Activity[]; occurrences: Occ[]; overdue: Occ[]; names: Record<string, string>;
}) {
  const { month, today, activities, occurrences } = props;
  const [selected, setSelected] = useState<Occ | null>(null);
  const [manage, setManage] = useState(false);
  const act = (id: string) => activities.find((a) => a.id === id);
  const canDo = (o: Occ) => props.isManager || (!!props.myEmployeeId && act(o.activity_id)?.responsible_id === props.myEmployeeId);

  // Kalender: fra mandag før den 1. til søndag etter siste dag
  const days = useMemo(() => {
    const first = `${month}-01`;
    const start = mondayOf(first);
    const [y, m] = month.split("-").map(Number);
    const last = addDays(new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10), -1);
    const end = addDays(mondayOf(last), 6);
    const out: string[] = [];
    for (let d = start; d <= end; d = addDays(d, 1)) out.push(d);
    return out;
  }, [month]);

  const tone = (o: Occ) => (o.status === "utfort" ? "ok" : o.status === "hoppet_over" ? "off" : o.due_date < today ? "crit" : "warn");
  const chip = { ok: "bg-ok-bg text-ok-fg", off: "bg-off-bg text-off-fg line-through", crit: "bg-crit-bg text-crit-fg", warn: "bg-card-muted text-ink" } as const;

  return (
    <>
      <PageHeader crumbs={props.crumbs} actions={props.isManager && <Button onClick={() => setManage(true)}><Settings2 className="size-4" /> Aktiviteter</Button>} />
      <div className="space-y-5 p-4 sm:p-6 lg:p-8">
        {props.overdue.length > 0 && (
          <Card className="border-crit-fg/40 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-crit-fg"><AlertTriangle className="size-4" /> {props.overdue.length} forfalte aktiviteter fra tidligere</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {props.overdue.map((o) => (
                <li key={o.id}><button onClick={() => setSelected(o)} className="rounded-lg bg-crit-bg px-2.5 py-1 text-[13px] text-crit-fg hover:opacity-80">{ikDate(o.due_date)} · {act(o.activity_id)?.title}</button></li>
              ))}
            </ul>
          </Card>
        )}

        <div className="flex items-center gap-2">
          <Link href={`?mnd=${shiftMonth(month, -1)}`} className={buttonClass("secondary", "px-2")} aria-label="Forrige måned"><ChevronLeft className="size-4" /></Link>
          <h2 className="min-w-40 text-center text-lg font-semibold first-letter:uppercase">{MONTH(month)}</h2>
          <Link href={`?mnd=${shiftMonth(month, 1)}`} className={buttonClass("secondary", "px-2")} aria-label="Neste måned"><ChevronRight className="size-4" /></Link>
          {month !== today.slice(0, 7) && <Link href="?" className={buttonClass("ghost")}>Denne måneden</Link>}
        </div>

        {/* Kalender (stor skjerm) */}
        <Card className="hidden overflow-hidden p-0 md:block">
          <div className="grid grid-cols-7 border-b border-line bg-card-muted text-center text-[12px] font-medium text-muted">
            {DOW.map((d) => <div key={d} className="py-2">{d}</div>)}
          </div>
          <div className="grid grid-cols-7">
            {days.map((d) => {
              const inMonth = d.startsWith(month);
              const list = occurrences.filter((o) => o.due_date === d);
              return (
                <div key={d} className={cn("min-h-24 border-r border-b border-line p-1.5 [&:nth-child(7n)]:border-r-0", !inMonth && "bg-card-muted/50")}>
                  <p className={cn("mb-1 text-right text-[12px] tabular-nums", d === today ? "font-semibold text-accent" : inMonth ? "text-muted" : "text-muted/50")}>{Number(d.slice(8))}</p>
                  <div className="space-y-1">
                    {list.map((o) => (
                      <button key={o.id} onClick={() => setSelected(o)} className={cn("block w-full truncate rounded-md px-1.5 py-0.5 text-left text-[12px]", chip[tone(o)])}>
                        {act(o.activity_id)?.title ?? "Aktivitet"}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        {/* Liste (mobil) */}
        <Card className="p-0 md:hidden">
          {occurrences.length === 0 ? <p className="p-4 text-sm text-muted">Ingen aktiviteter denne måneden.</p> : (
            <ul className="divide-y divide-line">
              {occurrences.map((o) => (
                <li key={o.id}>
                  <button onClick={() => setSelected(o)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
                    <span className={cn("w-12 shrink-0 text-sm tabular-nums", tone(o) === "crit" ? "font-semibold text-crit-fg" : "text-muted")}>{o.due_date.slice(8)}.{o.due_date.slice(5, 7)}</span>
                    <span className={cn("flex-1 text-sm", o.status !== "planlagt" && "text-muted line-through")}>{act(o.activity_id)?.title}</span>
                    {o.status === "utfort" ? <CheckCircle2 className="size-4 text-ok-fg" /> : tone(o) === "crit" ? <Badge tone="crit">Forfalt</Badge> : null}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="flex flex-wrap gap-3 text-[12px] text-muted">
          <span className="flex items-center gap-1.5"><span className="size-3 rounded bg-card-muted ring-1 ring-line" /> Planlagt</span>
          <span className="flex items-center gap-1.5"><span className="size-3 rounded bg-ok-bg" /> Utført</span>
          <span className="flex items-center gap-1.5"><span className="size-3 rounded bg-crit-bg" /> Forfalt</span>
          <span className="flex items-center gap-1.5"><span className="size-3 rounded bg-off-bg" /> Hoppet over</span>
        </div>
      </div>

      {selected && <OccurrenceModal occ={selected} activity={act(selected.activity_id)} canDo={canDo(selected)} employees={props.employees} names={props.names} today={today} onClose={() => setSelected(null)} />}
      {manage && <ActivitiesSheet activities={activities} employees={props.employees} onClose={() => setManage(false)} />}
    </>
  );
}

function OccurrenceModal({ occ, activity, canDo, employees, names, today, onClose }: { occ: Occ; activity?: Activity; canDo: boolean; employees: IkContext["employees"]; names: Record<string, string>; today: string; onClose: () => void }) {
  const router = useRouter();
  const [comment, setComment] = useState(occ.comment ?? "");
  const [pending, start] = useTransition();
  const set = (s: Occ["status"]) => start(async () => {
    const r = await setOccurrence(occ.id, s, comment);
    toast(r.message, r.ok ? "ok" : "error");
    if (r.ok) { router.refresh(); onClose(); }
  });
  const late = occ.status === "planlagt" && occ.due_date < today;
  return (
    <Modal open onClose={onClose} title={activity?.title ?? "Aktivitet"}>
      <div className="space-y-4 text-sm">
        <div className="flex flex-wrap gap-2">
          <Badge tone={late ? "crit" : occ.status === "utfort" ? "ok" : "off"}>{occ.status === "utfort" ? "Utført" : occ.status === "hoppet_over" ? "Hoppet over" : late ? "Forfalt" : "Planlagt"}</Badge>
          {activity && <Badge tone="off">{CATEGORY[activity.category]}</Badge>}
        </div>
        <dl className="grid grid-cols-2 gap-3">
          <div><dt className="text-[12px] text-muted">Frist</dt><dd>{ikDate(occ.due_date)}</dd></div>
          <div><dt className="text-[12px] text-muted">Ansvarlig</dt><dd>{employees.find((e) => e.id === activity?.responsible_id)?.name ?? "–"}</dd></div>
          {occ.done_at && <div className="col-span-2"><dt className="text-[12px] text-muted">{occ.status === "utfort" ? "Utført" : "Hoppet over"}</dt><dd>{ikDateTime(occ.done_at)}{occ.done_by && names[occ.done_by] && ` av ${names[occ.done_by]}`}</dd></div>}
        </dl>
        {activity?.description && <p className="whitespace-pre-wrap text-muted">{activity.description}</p>}
        {canDo ? (
          <>
            <div>
              <label htmlFor="o-comment" className="mb-1.5 block font-medium">Kommentar</label>
              <textarea id="o-comment" rows={2} className={cn(inputClass, "h-auto py-2")} value={comment} onChange={(e) => setComment(e.target.value)} maxLength={2000} placeholder="Hva ble gjort, funn, oppfølging …" />
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              {occ.status !== "planlagt" ? (
                <Button disabled={pending} onClick={() => set("planlagt")}><Undo2 className="size-4" /> Angre</Button>
              ) : (
                <>
                  <Button disabled={pending} onClick={() => set("hoppet_over")}><SkipForward className="size-4" /> Hopp over</Button>
                  <Button variant="primary" disabled={pending} onClick={() => set("utfort")}>{pending ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />} Utført</Button>
                </>
              )}
            </div>
          </>
        ) : (
          occ.comment && <p className="rounded-xl bg-card-muted p-3">«{occ.comment}»</p>
        )}
      </div>
    </Modal>
  );
}

function ActivitiesSheet({ activities, employees, onClose }: { activities: Activity[]; employees: IkContext["employees"]; onClose: () => void }) {
  const [edit, setEdit] = useState<Activity | "new" | null>(null);
  return (
    <Sheet open onClose={onClose} title="Aktiviteter i årshjulet" width="max-w-xl">
      {edit ? <ActivityForm a={edit === "new" ? null : edit} employees={employees} onDone={() => setEdit(null)} /> : (
        <div className="space-y-3">
          <ul className="divide-y divide-line rounded-2xl border border-line">
            {activities.map((a) => (
              <li key={a.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className={cn("text-sm font-medium", !a.is_active && "text-muted line-through")}>{a.title}</p>
                  <p className="text-[12px] text-muted">{freqText(a.frequency, a.interval_count)} fra {ikDate(a.start_date)} · {CATEGORY[a.category]}{a.responsible_id && ` · ${employees.find((e) => e.id === a.responsible_id)?.name ?? ""}`}</p>
                </div>
                <Button variant="ghost" className="px-2" aria-label={`Rediger ${a.title}`} onClick={() => setEdit(a)}><Pencil className="size-4" /></Button>
              </li>
            ))}
          </ul>
          <Button onClick={() => setEdit("new")}><Plus className="size-4" /> Ny aktivitet</Button>
        </div>
      )}
    </Sheet>
  );
}

function ActivityForm({ a, employees, onDone }: { a: Activity | null; employees: IkContext["employees"]; onDone: () => void }) {
  const router = useRouter();
  const [v, setV] = useState({
    title: a?.title ?? "", description: a?.description ?? "", category: (a?.category ?? "hms") as IkCategory, frequency: (a?.frequency ?? "arlig") as Freq,
    interval_count: a?.interval_count ?? 1, start_date: a?.start_date ?? "", end_date: a?.end_date ?? "", responsible_id: a?.responsible_id ?? "",
    remind_days_before: a?.remind_days_before ?? 7, is_active: a?.is_active ?? true,
  });
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => setV((p) => ({ ...p, [k]: val }));
  const label = "mb-1.5 block text-sm font-medium";
  const done = (r: { ok: boolean; message: string }) => { toast(r.message, r.ok ? "ok" : "error"); if (r.ok) { router.refresh(); onDone(); } };
  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="a-title" className={label}>Aktivitet</label>
        <input id="a-title" className={inputClass} value={v.title} onChange={(e) => set("title", e.target.value)} maxLength={200} placeholder="F.eks. «Vernerunde»" />
      </div>
      <div>
        <label htmlFor="a-desc" className={label}>Beskrivelse</label>
        <textarea id="a-desc" rows={2} className={cn(inputClass, "h-auto py-2")} value={v.description} onChange={(e) => set("description", e.target.value)} maxLength={2000} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="a-freq" className={label}>Hvor ofte</label>
          <select id="a-freq" className={inputClass} value={v.frequency} onChange={(e) => set("frequency", e.target.value as Freq)}>
            {(Object.keys(FREQ) as Freq[]).map((f) => <option key={f} value={f}>{freqText(f, 1)}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="a-int" className={label}>Hver</label>
          <select id="a-int" className={inputClass} value={v.interval_count} onChange={(e) => set("interval_count", Number(e.target.value))}>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n === 1 ? "gang" : `${n}. gang`}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="a-start" className={label}>Første gang</label>
          <input id="a-start" type="date" className={inputClass} value={v.start_date} onChange={(e) => set("start_date", e.target.value)} />
        </div>
        <div>
          <label htmlFor="a-end" className={label}>Siste gang (valgfritt)</label>
          <input id="a-end" type="date" className={inputClass} value={v.end_date} onChange={(e) => set("end_date", e.target.value)} />
        </div>
        <div>
          <label htmlFor="a-cat" className={label}>Kategori</label>
          <select id="a-cat" className={inputClass} value={v.category} onChange={(e) => set("category", e.target.value as IkCategory)}>
            {(Object.keys(CATEGORY) as IkCategory[]).map((c) => <option key={c} value={c}>{CATEGORY[c]}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="a-resp" className={label}>Ansvarlig</label>
          <select id="a-resp" className={inputClass} value={v.responsible_id} onChange={(e) => set("responsible_id", e.target.value)}>
            <option value="">Ingen</option>
            {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
        </div>
      </div>
      <Switch checked={v.is_active} onChange={(x) => set("is_active", x)} label="Aktiv" description="Når den er av, lages ingen nye forekomster." />
      <p className="text-[12px] text-muted">Den ansvarlige kan selv markere aktiviteten som utført.</p>
      <div className="flex items-center gap-2">
        {a && <Button variant="ghost" className="text-crit-fg" onClick={() => setConfirm(true)}><Trash2 className="size-4" /> Fjern</Button>}
        <Button className="ml-auto" onClick={onDone}>Tilbake</Button>
        <Button variant="primary" disabled={pending} onClick={() => start(async () => done(await saveActivity({ id: a?.id, ...v, end_date: v.end_date || null, responsible_id: v.responsible_id || null })))}>
          {pending && <Loader2 className="size-4 animate-spin" />} Lagre
        </Button>
      </div>
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Fjerne aktiviteten?">
        <p className="text-sm text-muted">Aktiviteten fjernes fra årshjulet. Utførte forekomster beholdes i historikken.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={() => setConfirm(false)}>Avbryt</Button>
          <Button variant="primary" className="bg-crit-fg hover:bg-crit-fg/90" disabled={pending} onClick={() => start(async () => { done(await archiveActivity(a!.id)); setConfirm(false); })}>Fjern</Button>
        </div>
      </Modal>
    </div>
  );
}
