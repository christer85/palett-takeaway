"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, ClipboardList, Loader2, Pencil, Plus, Settings2, Trash2, X } from "lucide-react";
import { ikDateTime } from "@/lib/ik";
import { osloDateString } from "@/lib/format";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { Sheet } from "@/components/ui/Sheet";
import { Switch } from "@/components/ui/Switch";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { WhoPicker, whoName, type Staff } from "@/components/ik/WhoPicker";
import { archiveSetup, completeCleaning, saveChecklist, tickCleaning } from "./actions";
import { FREQ, TIMING, WEEKDAYS, occurrence, type Checklist, type CleaningLog, type Freq, type Timing } from "./types";

const freqLabel = (l: Checklist) => (l.timing ? TIMING[l.timing] : l.frequency === "ukentlig" && l.weekday ? `Hver ${WEEKDAYS[l.weekday - 1]}` : FREQ[l.frequency]);

export function CleaningPanel({ isManager, isKitchen, checklists, logs, names, staff, myEmployeeId }: {
  isManager: boolean; isKitchen: boolean; checklists: Checklist[]; logs: CleaningLog[]; names: Record<string, string>; staff: Staff[]; myEmployeeId: string | null;
}) {
  const [doing, setDoing] = useState<{ list: Checklist; period: string; progress: string[] } | null>(null);
  const [setup, setSetup] = useState(false);
  const today = osloDateString();
  const active = checklists.filter((l) => l.is_active);

  // Hva skal gjøres nå (i dag eller forfalt), og hva er sist fullført
  const due = useMemo(
    () => active.map((l) => ({ l, o: occurrence(l, logs, today) })).filter((x) => x.o) as { l: Checklist; o: NonNullable<ReturnType<typeof occurrence>> }[],
    [active, logs, today],
  );
  const lastDone = useMemo(() => {
    const m = new Map<string, CleaningLog>();
    for (const g of logs) if (g.completed_at && !m.has(g.checklist_id)) m.set(g.checklist_id, g);
    return m;
  }, [logs]);
  const notDue = active.filter((l) => !due.some((d) => d.l.id === l.id));

  return (
    <div className="space-y-6">
      <div className="flex items-center">
        <p className="text-sm text-muted">Kryss av punktene etter hvert. Hvert punkt lagres med en gang.</p>
        {isManager && <Button className="ml-auto" onClick={() => setSetup(true)}><Settings2 className="size-4" /> Lister</Button>}
      </div>

      {active.length === 0 ? (
        <Card className="p-0"><EmptyState icon={ClipboardList} title="Ingen renholdslister" text="En leder må lage listene først." /></Card>
      ) : due.length === 0 ? (
        <Card className="p-0"><EmptyState icon={CheckCircle2} title="Alt er gjort" text="Ingen lister skal tas nå." /></Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {due.map(({ l, o }) => {
            const started = o.progress?.items_done.length ?? 0;
            const last = lastDone.get(l.id);
            return (
              <button key={l.id} onClick={() => setDoing({ list: l, period: o.period, progress: o.progress?.items_done ?? [] })}
                className={cn("rounded-[var(--radius-card)] border bg-card p-4 text-left hover:bg-card-muted/60", o.overdue ? "border-crit-fg/60" : "border-warn-fg/60")}>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{l.name}</span>
                  {o.overdue ? <Badge tone="crit"><Clock className="size-3" /> {o.dueLabel}</Badge> : <Badge tone="warn"><Clock className="size-3" /> {o.dueLabel}</Badge>}
                </div>
                <p className="mt-0.5 text-[12px] text-muted">{freqLabel(l)}{l.area && ` · ${l.area}`} · {l.items.length} punkter</p>
                <p className="mt-3 text-[12px] text-muted">
                  {started > 0 ? `Påbegynt: ${started} av ${l.items.length} gjort` : last ? `Sist fullført: ${ikDateTime(last.completed_at!)} · ${whoName(last.performed_by, last.created_by, staff, names)}` : "Ikke fullført ennå"}
                </p>
              </button>
            );
          })}
        </div>
      )}

      {notDue.length > 0 && (
        <p className="text-[12px] text-muted">
          Ikke aktuelle nå: {notDue.map((l) => `${l.name} (${freqLabel(l).toLowerCase()})`).join(", ")}.
        </p>
      )}

      {doing && (
        <DoChecklist list={doing.list} period={doing.period} initialDone={doing.progress} staff={staff} isKitchen={isKitchen} myEmployeeId={myEmployeeId} onClose={() => setDoing(null)} />
      )}
      {setup && <ChecklistsSheet checklists={checklists} onClose={() => setSetup(false)} />}
    </div>
  );
}

/**
 * Ta en sjekkliste. Hvert punkt lagres med en gang det krysses av, så ingenting går tapt
 * om listen ikke blir fullført. «Ferdig» fullfører; mangler noe, må det skrives en kommentar.
 */
export function DoChecklist({ list, period, initialDone, staff, isKitchen, myEmployeeId, onClose }: {
  list: Checklist; period: string; initialDone: string[]; staff: Staff[]; isKitchen: boolean; myEmployeeId: string | null; onClose: () => void;
}) {
  const router = useRouter();
  const [done, setDone] = useState<string[]>(initialDone);
  const [comment, setComment] = useState("");
  const [who, setWho] = useState(isKitchen ? "" : myEmployeeId ?? "");
  const [saving, setSaving] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const all = done.length === list.items.length;
  const needWho = isKitchen && !who;

  const toggle = (i: string) => {
    if (needWho) return toast("Velg navnet ditt først.", "error");
    const on = !done.includes(i);
    setDone((d) => (on ? [...d, i] : d.filter((x) => x !== i)));
    setSaving(i);
    start(async () => {
      const r = await tickCleaning(list.id, period, i, on, who || null);
      setSaving(null);
      if (!r.ok) {
        setDone((d) => (on ? d.filter((x) => x !== i) : [...d, i]));
        toast(r.message, "error");
      }
    });
  };
  const close = () => {
    router.refresh();
    onClose();
  };

  return (
    <Sheet open onClose={close} title={list.name} subtitle={`${freqLabel(list)}${list.area ? ` · ${list.area}` : ""}`}
      footer={<>
        <Button onClick={close} className="h-11 flex-1 sm:flex-none">{done.length ? "Lukk (lagret)" : "Avbryt"}</Button>
        <Button variant="primary" className="h-11 flex-1 sm:ml-auto sm:flex-none" disabled={pending || !done.length || needWho}
          onClick={() => start(async () => { const r = await completeCleaning(list.id, period, comment, who || null); toast(r.message, r.ok ? "ok" : "error"); if (r.ok) close(); })}>
          {pending && !saving && <Loader2 className="size-4 animate-spin" />} Ferdig ({done.length}/{list.items.length})
        </Button>
      </>}>
      <div className="space-y-4">
        {(isKitchen || staff.length > 0) && <WhoPicker staff={staff} value={who} onChange={setWho} required={isKitchen} id={`who-${list.id}`} />}
        <ul className="space-y-2">
          {list.items.map((i) => {
            const on = done.includes(i);
            return (
              <li key={i}>
                <button type="button" onClick={() => toggle(i)} aria-pressed={on} disabled={saving === i}
                  className={cn("flex w-full items-center gap-3 rounded-2xl border px-4 py-3.5 text-left text-[15px]", on ? "border-ok-fg/40 bg-ok-bg" : "border-line hover:bg-card-muted")}>
                  {saving === i ? <Loader2 className="size-6 shrink-0 animate-spin text-muted" /> : on ? <CheckCircle2 className="size-6 shrink-0 text-ok-fg" /> : <span className="size-6 shrink-0 rounded-full border-2 border-line" />}
                  {i}
                </button>
              </li>
            );
          })}
        </ul>
        <div>
          <label htmlFor="cl-comment" className="mb-1.5 block text-sm font-medium">Kommentar {all ? "(valgfritt)" : "(påkrevd hvis noe ikke er gjort)"}</label>
          <input id="cl-comment" className={inputClass} value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} />
        </div>
      </div>
    </Sheet>
  );
}

function ChecklistsSheet({ checklists, onClose }: { checklists: Checklist[]; onClose: () => void }) {
  const [edit, setEdit] = useState<Checklist | "new" | null>(null);
  return (
    <Sheet open onClose={onClose} title="Renholdslister">
      {edit ? (
        <ChecklistForm list={edit === "new" ? null : edit} onDone={() => setEdit(null)} />
      ) : (
        <div className="space-y-3">
          <ul className="divide-y divide-line rounded-2xl border border-line">
            {checklists.map((l) => (
              <li key={l.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className={cn("text-sm font-medium", !l.is_active && "text-muted line-through")}>{l.name}</p>
                  <p className="text-[12px] text-muted">{l.timing ? TIMING[l.timing] : FREQ[l.frequency]} · {l.items.length} punkter</p>
                </div>
                <Button variant="ghost" className="px-2" aria-label={`Rediger ${l.name}`} onClick={() => setEdit(l)}><Pencil className="size-4" /></Button>
              </li>
            ))}
          </ul>
          <Button onClick={() => setEdit("new")}><Plus className="size-4" /> Ny liste</Button>
        </div>
      )}
    </Sheet>
  );
}

function ChecklistForm({ list, onDone }: { list: Checklist | null; onDone: () => void }) {
  const router = useRouter();
  const [name, setName] = useState(list?.name ?? "");
  const [area, setArea] = useState(list?.area ?? "");
  const [freq, setFreq] = useState<Freq>(list?.frequency ?? "daglig");
  const [timing, setTiming] = useState<Timing>(list?.timing ?? null);
  const [weekday, setWeekday] = useState<number | null>(list?.weekday ?? null);
  const [items, setItems] = useState<string[]>(list?.items.length ? list.items : [""]);
  const [active, setActive] = useState(list?.is_active ?? true);
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  const label = "mb-1.5 block text-sm font-medium";

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="c-name" className={label}>Navn</label>
        <input id="c-name" className={inputClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={100} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="c-area" className={label}>Område</label>
          <input id="c-area" className={inputClass} value={area} onChange={(e) => setArea(e.target.value)} maxLength={200} />
        </div>
        <div>
          <label htmlFor="c-freq" className={label}>Hyppighet</label>
          <select id="c-freq" className={inputClass} value={timing ? "daglig" : freq} disabled={!!timing} onChange={(e) => setFreq(e.target.value as Freq)}>
            {(Object.keys(FREQ) as Freq[]).map((f) => <option key={f} value={f}>{FREQ[f]}</option>)}
          </select>
        </div>
      </div>
      {!timing && freq === "ukentlig" && (
        <div>
          <label htmlFor="c-weekday" className={label}>Ukedag</label>
          <select id="c-weekday" className={inputClass} value={weekday ?? ""} onChange={(e) => setWeekday(e.target.value ? Number(e.target.value) : null)}>
            <option value="">Velg dag</option>
            {WEEKDAYS.map((d, i) => <option key={d} value={i + 1}>{d[0].toUpperCase() + d.slice(1)}</option>)}
          </select>
          <p className="mt-1.5 text-[12px] text-muted">Vises bare den dagen. Blir den ikke gjort, står den som forfalt til den er gjort.</p>
        </div>
      )}
      <div>
        <label htmlFor="c-timing" className={label}>Når</label>
        <select id="c-timing" className={inputClass} value={timing ?? ""} onChange={(e) => setTiming((e.target.value || null) as Timing)}>
          <option value="">Når som helst</option>
          <option value="apning">Ved åpning</option>
          <option value="stenging">Ved stenging</option>
        </select>
        {timing && (
          <p className="mt-1.5 text-[12px] text-muted">
            Tas hver dag. Vises på Min side for de som jobber. Ledere får varsel hvis den ikke er tatt én time etter {timing === "apning" ? "første" : "siste"} vakt.
          </p>
        )}
      </div>
      <div>
        <span className={label}>Punkter</span>
        <ul className="space-y-2">
          {items.map((it, i) => (
            <li key={i} className="flex gap-2">
              <input aria-label={`Punkt ${i + 1}`} className={inputClass} value={it} maxLength={200}
                onChange={(e) => setItems(items.map((x, j) => (j === i ? e.target.value : x)))} />
              <Button variant="ghost" className="px-2" aria-label="Fjern punkt" onClick={() => setItems(items.filter((_, j) => j !== i))}><X className="size-4" /></Button>
            </li>
          ))}
        </ul>
        <Button variant="ghost" className="mt-2 h-8 px-2 text-[13px]" onClick={() => setItems([...items, ""])}><Plus className="size-4" /> Legg til punkt</Button>
      </div>
      <Switch checked={active} onChange={setActive} label="I bruk" />
      <div className="flex items-center gap-2">
        {list && <Button variant="ghost" className="text-crit-fg" onClick={() => setConfirm(true)}><Trash2 className="size-4" /> Fjern</Button>}
        <Button className="ml-auto" onClick={onDone}>Tilbake</Button>
        <Button variant="primary" disabled={pending}
          onClick={() => start(async () => { const r = await saveChecklist({ id: list?.id, name, area, frequency: freq, items, is_active: active, timing, weekday }); toast(r.message, r.ok ? "ok" : "error"); if (r.ok) { router.refresh(); onDone(); } })}>
          {pending && <Loader2 className="size-4 animate-spin" />} Lagre
        </Button>
      </div>
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Fjerne listen?">
        <p className="text-sm text-muted">Listen fjernes. Tidligere registreringer beholdes i arkivet.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={() => setConfirm(false)}>Avbryt</Button>
          <Button variant="primary" className="bg-crit-fg hover:bg-crit-fg/90" disabled={pending}
            onClick={() => start(async () => { const r = await archiveSetup("ik_cleaning_checklists", list!.id); toast(r.message, r.ok ? "ok" : "error"); if (r.ok) { router.refresh(); setConfirm(false); onDone(); } })}>Fjern</Button>
        </div>
      </Modal>
    </div>
  );
}
