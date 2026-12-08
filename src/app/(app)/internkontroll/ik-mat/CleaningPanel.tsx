"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, ClipboardList, Loader2, Pencil, Plus, Settings2, Trash2, X } from "lucide-react";
import { ikDateTime } from "@/lib/ik";
import { addDays, osloDateString } from "@/lib/format";
import { mondayOf } from "@/lib/period";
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
import { archiveSetup, logCleaning, removeLog, saveChecklist } from "./actions";
import { FREQ, TIMING, type Checklist, type CleaningLog, type Freq, type Timing } from "./types";

/** Første dato i inneværende periode for en hyppighet (Oslo-dato) */
function periodStart(freq: Freq, today: string) {
  switch (freq) {
    case "daglig": return today;
    case "ukentlig": return mondayOf(today);
    case "manedlig": return today.slice(0, 8) + "01";
    case "kvartalsvis": return addDays(today, -91);
    case "halvarlig": return addDays(today, -182);
    case "arlig": return addDays(today, -364);
  }
}

export function CleaningPanel({ isManager, checklists, logs, names }: { isManager: boolean; checklists: Checklist[]; logs: CleaningLog[]; names: Record<string, string> }) {
  const router = useRouter();
  const [doing, setDoing] = useState<Checklist | null>(null);
  const [setup, setSetup] = useState(false);
  const [, start] = useTransition();
  const today = osloDateString();
  const active = checklists.filter((l) => l.is_active);

  const lastDone = useMemo(() => {
    const m = new Map<string, CleaningLog>();
    for (const l of logs) if (!m.has(l.checklist_id)) m.set(l.checklist_id, l);
    return m;
  }, [logs]);

  return (
    <div className="space-y-6">
      <div className="flex items-center">
        <p className="text-sm text-muted">Kryss av punktene etter hvert renhold.</p>
        {isManager && <Button className="ml-auto" onClick={() => setSetup(true)}><Settings2 className="size-4" /> Lister</Button>}
      </div>

      {active.length === 0 ? (
        <Card className="p-0"><EmptyState icon={ClipboardList} title="Ingen renholdslister" text="En leder må lage listene først." /></Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {active.map((l) => {
            const last = lastDone.get(l.id);
            const doneNow = last && osloDateString(new Date(last.done_at)) >= periodStart(l.frequency, today);
            return (
              <button key={l.id} onClick={() => setDoing(l)}
                className={cn("rounded-[var(--radius-card)] border bg-card p-4 text-left hover:bg-card-muted/60", doneNow ? "border-line" : "border-warn-fg/60")}>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{l.name}</span>
                  {doneNow ? <Badge tone="ok"><CheckCircle2 className="size-3" /> Utført</Badge> : <Badge tone="warn"><Clock className="size-3" /> Skal gjøres</Badge>}
                </div>
                <p className="mt-0.5 text-[12px] text-muted">{l.timing ? TIMING[l.timing] : FREQ[l.frequency]}{l.area && ` · ${l.area}`} · {l.items.length} punkter</p>
                <p className="mt-3 text-[12px] text-muted">{last ? `Sist: ${ikDateTime(last.done_at)} · ${names[last.created_by ?? ""] ?? ""}` : "Ikke utført siste 30 dager"}</p>
              </button>
            );
          })}
        </div>
      )}

      <Card className="p-0">
        <div className="border-b border-line px-4 py-3"><CardTitle>Siste 30 dager</CardTitle></div>
        {logs.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted">Ingen registreringer.</p>
        ) : (
          <ul className="divide-y divide-line">
            {logs.slice(0, 150).map((g) => {
              const list = checklists.find((l) => l.id === g.checklist_id);
              const total = list?.items.length ?? g.items_done.length;
              return (
                <li key={g.id} className="flex items-start gap-3 px-4 py-2.5 text-[13px]">
                  <span className="w-36 shrink-0 text-muted tabular-nums">{ikDateTime(g.done_at)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="font-medium">{list?.name ?? "Slettet liste"}</span>
                    <span className={cn("ml-2 tabular-nums", g.items_done.length < total ? "text-warn-fg" : "text-muted")}>{g.items_done.length}/{total}</span>
                    <span className="text-muted"> · {names[g.created_by ?? ""] ?? "–"}</span>
                    {g.comment && <span className="block text-muted">«{g.comment}»</span>}
                  </span>
                  {isManager && (
                    <button aria-label="Fjern registrering" className="rounded p-1 text-muted hover:text-crit-fg"
                      onClick={() => start(async () => { const r = await removeLog("ik_cleaning_logs", g.id); toast(r.message, r.ok ? "ok" : "error"); if (r.ok) router.refresh(); })}>
                      <Trash2 className="size-3.5" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {doing && <DoChecklist list={doing} onClose={() => setDoing(null)} />}
      {setup && <ChecklistsSheet checklists={checklists} onClose={() => setSetup(false)} />}
    </div>
  );
}

export function DoChecklist({ list, onClose }: { list: Checklist; onClose: () => void }) {
  const router = useRouter();
  const [done, setDone] = useState<string[]>([]);
  const [comment, setComment] = useState("");
  const [pending, start] = useTransition();
  const all = done.length === list.items.length;
  const toggle = (i: string) => setDone((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i]));

  return (
    <Sheet open onClose={onClose} title={list.name} subtitle={`${list.timing ? TIMING[list.timing] : FREQ[list.frequency]}${list.area ? ` · ${list.area}` : ""}`}
      footer={<>
        <Button onClick={onClose} className="h-11 flex-1 sm:flex-none">Avbryt</Button>
        <Button variant="primary" className="h-11 flex-1 sm:ml-auto sm:flex-none" disabled={pending || !done.length}
          onClick={() => start(async () => { const r = await logCleaning(list.id, done, comment); toast(r.message, r.ok ? "ok" : "error"); if (r.ok) { router.refresh(); onClose(); } })}>
          {pending && <Loader2 className="size-4 animate-spin" />} Ferdig ({done.length}/{list.items.length})
        </Button>
      </>}>
      <div className="space-y-4">
        <ul className="space-y-2">
          {list.items.map((i) => {
            const on = done.includes(i);
            return (
              <li key={i}>
                <button type="button" onClick={() => toggle(i)} aria-pressed={on}
                  className={cn("flex w-full items-center gap-3 rounded-2xl border px-4 py-3.5 text-left text-[15px]", on ? "border-ok-fg/40 bg-ok-bg" : "border-line hover:bg-card-muted")}>
                  {on ? <CheckCircle2 className="size-6 shrink-0 text-ok-fg" /> : <span className="size-6 shrink-0 rounded-full border-2 border-line" />}
                  {i}
                </button>
              </li>
            );
          })}
        </ul>
        <Button variant="ghost" className="h-8 px-2 text-[13px]" onClick={() => setDone(all ? [] : [...list.items])}>{all ? "Fjern alle" : "Kryss av alle"}</Button>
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
          onClick={() => start(async () => { const r = await saveChecklist({ id: list?.id, name, area, frequency: freq, items, is_active: active, timing }); toast(r.message, r.ok ? "ok" : "error"); if (r.ok) { router.refresh(); onDone(); } })}>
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
