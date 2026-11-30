"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Circle, FileText, Loader2, MessageSquare, Pencil, Plus, Trash2 } from "lucide-react";
import {
  CATEGORY, SEVERITY, SOURCE, STATUS, deviationNo, ikDate, ikDateTime, isOverdue,
  type IkCategory, type IkSeverity, type IkStatus,
} from "@/lib/ik";
import { osloDateString } from "@/lib/format";
import type { IkContext } from "@/lib/data/ik";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Sheet } from "@/components/ui/Sheet";
import { Skeleton } from "@/components/ui/Skeleton";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import {
  addDeviationAction, addDeviationComment, deleteDeviation, getDeviationDetail, setActionDone,
  setDeviationStatus, updateDeviation, type DeviationDetail, type DeviationPatch,
} from "../actions";
import { PhotoPicker, uploadDeviationFiles } from "./PhotoPicker";

const label = "mb-1.5 block text-sm font-medium";

export function DeviationSheet({ id, ctx, onClose }: { id: string; ctx: Pick<IkContext, "isManager" | "employees" | "myEmployeeId">; onClose: () => void }) {
  const router = useRouter();
  const [data, setData] = useState<DeviationDetail | null | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  const [closing, setClosing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, start] = useTransition();

  const load = useCallback(() => getDeviationDetail(id).then(setData), [id]);
  useEffect(() => {
    let live = true;
    getDeviationDetail(id).then((d) => live && setData(d));
    return () => {
      live = false;
    };
  }, [id]);

  const run = (p: Promise<{ ok: boolean; message: string }>, after?: () => void) =>
    start(async () => {
      const r = await p;
      if (r.message) toast(r.message, r.ok ? "ok" : "error");
      if (r.ok) {
        after?.();
        await load();
        router.refresh();
      }
    });

  const empName = (eid: string | null) => ctx.employees.find((e) => e.id === eid)?.name ?? "–";

  if (data === undefined) {
    return (
      <Sheet open onClose={onClose} title="Avvik">
        <div className="space-y-3"><Skeleton className="h-6 w-2/3" /><Skeleton className="h-24" /><Skeleton className="h-40" /></div>
      </Sheet>
    );
  }
  if (data === null) {
    return (
      <Sheet open onClose={onClose} title="Avvik">
        <p className="text-sm text-muted">Fant ikke avviket, eller du har ikke tilgang til det.</p>
      </Sheet>
    );
  }

  const d = data.deviation;
  const manage = data.canManage;
  const today = osloDateString();
  const overdue = isOverdue(d.due_date, d.status, today);

  return (
    <Sheet
      open
      onClose={onClose}
      width="max-w-2xl"
      title={d.title}
      subtitle={
        <span className="flex flex-wrap items-center gap-1.5">
          <span className="font-medium tabular-nums">{deviationNo(d.year, d.number)}</span>·
          <Badge tone={STATUS[d.status].tone} dot>{STATUS[d.status].label}</Badge>
          <Badge tone={SEVERITY[d.severity].tone}>{SEVERITY[d.severity].label}</Badge>
          <Badge tone="off">{CATEGORY[d.category]}</Badge>
          {d.deleted_at && <Badge tone="crit">I arkivet</Badge>}
        </span>
      }
      footer={
        manage && !d.deleted_at && (
          <>
            <Button variant="ghost" className="text-crit-fg" onClick={() => setConfirmDelete(true)}><Trash2 className="size-4" /> Slett</Button>
            {!editing && <Button onClick={() => setEditing(true)}><Pencil className="size-4" /> Rediger</Button>}
            <div className="ml-auto flex gap-2">
              {d.status === "lukket" ? (
                <Button onClick={() => run(setDeviationStatus(d.id, "apen"))} disabled={pending}>Åpne igjen</Button>
              ) : (
                <>
                  {d.status === "apen" && <Button onClick={() => run(setDeviationStatus(d.id, "under_behandling"))} disabled={pending}>Under behandling</Button>}
                  <Button variant="primary" onClick={() => setClosing(true)} disabled={pending}><CheckCircle2 className="size-4" /> Lukk avvik</Button>
                </>
              )}
            </div>
          </>
        )
      }
    >
      <div className="space-y-7">
        {editing ? (
          <EditForm d={d} employees={ctx.employees} pending={pending}
            onCancel={() => setEditing(false)}
            onSave={(patch) => run(updateDeviation(d.id, patch), () => setEditing(false))} />
        ) : (
          <>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
              <Info k="Tidspunkt" v={ikDateTime(d.occurred_at)} />
              <Info k="Sted" v={d.place || "–"} />
              <Info k="Registrert av" v={data.names[d.created_by ?? ""] ?? "–"} />
              <Info k="Ansvarlig" v={empName(d.responsible_id)} />
              <Info k="Frist" v={<span className={cn(overdue && "font-medium text-crit-fg")}>{ikDate(d.due_date)}{overdue && " (forfalt)"}</span>} />
              <Info k="Kilde" v={SOURCE[d.source]} />
              {d.status === "lukket" && <Info k="Lukket" v={`${ikDate(d.closed_at)} av ${data.names[d.closed_by ?? ""] ?? "–"}`} />}
              {manage && d.person_involved && <Info k="Gjelder person" v={d.person_involved} />}
            </dl>

            <Text title="Hva skjedde" body={d.description} />
            <Text title="Strakstiltak" body={d.immediate_action} />
            {(manage || d.cause) && <Text title="Årsak" body={d.cause} empty={manage ? "Ikke vurdert ennå. Trykk «Rediger» for å fylle ut." : undefined} />}
            {d.status === "lukket" && <Text title="Avsluttet med" body={d.closing_comment} />}
          </>
        )}

        <Attachments deviationId={d.id} locationId={d.location_id} items={data.attachments} canAdd={!d.deleted_at} onAdded={() => { load(); router.refresh(); }} />

        <Actions data={data} ctx={ctx} pending={pending} run={run} />

        <Timeline data={data} canComment={!d.deleted_at} pending={pending} run={run} />
      </div>

      <CloseModal open={closing} onClose={() => setClosing(false)} pending={pending}
        onConfirm={(comment) => run(setDeviationStatus(d.id, "lukket", comment), () => setClosing(false))} />

      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Slette avviket?">
        <p className="text-sm text-muted">Avviket flyttes til arkivet og vises ikke lenger i lista. Det kan gjenopprettes, og historikken beholdes.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={() => setConfirmDelete(false)}>Avbryt</Button>
          <Button variant="primary" className="bg-crit-fg hover:bg-crit-fg/90" disabled={pending}
            onClick={() => run(deleteDeviation(d.id), () => { setConfirmDelete(false); onClose(); })}>Slett</Button>
        </div>
      </Modal>
    </Sheet>
  );
}

function Info({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[12px] text-muted">{k}</dt>
      <dd className="mt-0.5 truncate">{v}</dd>
    </div>
  );
}

function Text({ title, body, empty }: { title: string; body: string | null; empty?: string }) {
  if (!body && !empty) return null;
  return (
    <section>
      <h3 className="mb-1 text-sm font-semibold">{title}</h3>
      <p className={cn("text-sm whitespace-pre-wrap", !body && "text-muted")}>{body || empty}</p>
    </section>
  );
}

type Dev = DeviationDetail["deviation"];

function EditForm({ d, employees, pending, onCancel, onSave }: { d: Dev; employees: IkContext["employees"]; pending: boolean; onCancel: () => void; onSave: (p: DeviationPatch) => void }) {
  const [v, setV] = useState({
    title: d.title,
    category: d.category as IkCategory,
    severity: d.severity as IkSeverity,
    description: d.description ?? "",
    place: d.place ?? "",
    immediate_action: d.immediate_action ?? "",
    cause: d.cause ?? "",
    person_involved: d.person_involved ?? "",
    responsible_id: d.responsible_id ?? "",
    due_date: d.due_date ?? "",
  });
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => setV((p) => ({ ...p, [k]: val }));
  const area = cn(inputClass, "h-auto py-2");
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); onSave(v); }}>
      <div>
        <label htmlFor="e-title" className={label}>Overskrift</label>
        <input id="e-title" className={inputClass} value={v.title} onChange={(e) => set("title", e.target.value)} maxLength={200} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="e-cat" className={label}>Kategori</label>
          <select id="e-cat" className={inputClass} value={v.category} onChange={(e) => set("category", e.target.value as IkCategory)}>
            {(Object.keys(CATEGORY) as IkCategory[]).map((c) => <option key={c} value={c}>{CATEGORY[c]}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="e-sev" className={label}>Alvorlighet</label>
          <select id="e-sev" className={inputClass} value={v.severity} onChange={(e) => set("severity", e.target.value as IkSeverity)}>
            {(Object.keys(SEVERITY) as IkSeverity[]).map((s) => <option key={s} value={s}>{SEVERITY[s].label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="e-resp" className={label}>Ansvarlig</label>
          <select id="e-resp" className={inputClass} value={v.responsible_id} onChange={(e) => set("responsible_id", e.target.value)}>
            <option value="">Ikke valgt</option>
            {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="e-due" className={label}>Frist</label>
          <input id="e-due" type="date" className={inputClass} value={v.due_date} onChange={(e) => set("due_date", e.target.value)} />
        </div>
      </div>
      <div>
        <label htmlFor="e-desc" className={label}>Hva skjedde</label>
        <textarea id="e-desc" rows={3} className={area} value={v.description} onChange={(e) => set("description", e.target.value)} />
      </div>
      <div>
        <label htmlFor="e-imm" className={label}>Strakstiltak</label>
        <textarea id="e-imm" rows={2} className={area} value={v.immediate_action} onChange={(e) => set("immediate_action", e.target.value)} />
      </div>
      <div>
        <label htmlFor="e-cause" className={label}>Årsak</label>
        <textarea id="e-cause" rows={3} className={area} value={v.cause} onChange={(e) => set("cause", e.target.value)} placeholder="Hvorfor skjedde det? Hva gjorde at det var mulig?" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="e-place" className={label}>Sted</label>
          <input id="e-place" className={inputClass} value={v.place} onChange={(e) => set("place", e.target.value)} />
        </div>
        <div>
          <label htmlFor="e-person" className={label}>Gjelder person</label>
          <input id="e-person" className={inputClass} value={v.person_involved} onChange={(e) => set("person_involved", e.target.value)} />
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" onClick={onCancel}>Avbryt</Button>
        <Button type="submit" variant="primary" disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />} Lagre</Button>
      </div>
    </form>
  );
}

function Attachments({ deviationId, locationId, items, canAdd, onAdded }: { deviationId: string; locationId: string; items: DeviationDetail["attachments"]; canAdd: boolean; onAdded: () => void }) {
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  if (!items.length && !canAdd) return null;
  return (
    <section>
      <h3 className="mb-2 text-sm font-semibold">Bilder og dokumenter</h3>
      {items.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-2">
          {items.map((a) =>
            a.url ? (
              <a key={a.id} href={a.url} target="_blank" rel="noreferrer" className="block size-24 overflow-hidden rounded-xl border border-line bg-card-muted">
                {a.mime_type.startsWith("image/") ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={a.url} alt={a.file_name} className="size-full object-cover" />
                ) : (
                  <span className="flex size-full flex-col items-center justify-center gap-1 p-1 text-center text-[11px] text-muted"><FileText className="size-5" />{a.file_name}</span>
                )}
              </a>
            ) : null,
          )}
        </div>
      )}
      {canAdd && (
        <div className="space-y-2">
          <PhotoPicker files={files} onChange={setFiles} />
          {files.length > 0 && (
            <Button disabled={busy} onClick={async () => {
              setBusy(true);
              const r = await uploadDeviationFiles(locationId, deviationId, files);
              setBusy(false);
              if (r.message) toast(r.message, r.ok ? "ok" : "error");
              setFiles([]);
              onAdded();
            }}>
              {busy && <Loader2 className="size-4 animate-spin" />} Last opp {files.length === 1 ? "bildet" : `${files.length} filer`}
            </Button>
          )}
        </div>
      )}
    </section>
  );
}

type Run = (p: Promise<{ ok: boolean; message: string }>, after?: () => void) => void;

function Actions({ data, ctx, pending, run }: { data: DeviationDetail; ctx: Pick<IkContext, "employees" | "myEmployeeId">; pending: boolean; run: Run }) {
  const [adding, setAdding] = useState(false);
  const [desc, setDesc] = useState("");
  const [resp, setResp] = useState("");
  const [due, setDue] = useState("");
  const manage = data.canManage && !data.deviation.deleted_at;
  if (!data.actions.length && !manage) return null;
  const today = osloDateString();
  return (
    <section>
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-semibold">Korrigerende tiltak</h3>
        {manage && !adding && <Button variant="ghost" className="h-8 px-2 text-[13px]" onClick={() => setAdding(true)}><Plus className="size-4" /> Nytt tiltak</Button>}
      </div>
      {data.actions.length === 0 && !adding && <p className="text-sm text-muted">Ingen tiltak ennå. Legg til hva som skal gjøres for at det ikke skjer igjen.</p>}
      <ul className="divide-y divide-line rounded-2xl border border-line empty:hidden">
        {data.actions.map((a) => {
          const canTick = data.canManage || a.responsible_id === ctx.myEmployeeId;
          const late = !a.done_at && !!a.due_date && a.due_date < today;
          return (
            <li key={a.id} className="flex items-start gap-3 px-3 py-2.5">
              <button type="button" disabled={!canTick || pending} aria-label={a.done_at ? "Marker som ikke utført" : "Marker som utført"}
                onClick={() => run(setActionDone(a.id, !a.done_at))} className="mt-0.5 text-muted enabled:hover:text-ink disabled:opacity-50">
                {a.done_at ? <CheckCircle2 className="size-5 text-ok-fg" /> : <Circle className="size-5" />}
              </button>
              <div className="min-w-0 flex-1 text-sm">
                <p className={cn(a.done_at && "text-muted line-through")}>{a.description}</p>
                <p className="mt-0.5 text-[12px] text-muted">
                  {ctx.employees.find((e) => e.id === a.responsible_id)?.name ?? "Ingen ansvarlig"}
                  {a.due_date && <span className={cn(late && "font-medium text-crit-fg")}> · frist {ikDate(a.due_date)}</span>}
                  {a.done_at && <> · utført {ikDate(a.done_at)}{a.done_by && data.names[a.done_by] ? ` av ${data.names[a.done_by]}` : ""}</>}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
      {adding && (
        <form className="mt-3 space-y-2 rounded-2xl border border-line p-3"
          onSubmit={(e) => { e.preventDefault(); run(addDeviationAction(data.deviation.id, desc, resp || null, due || null), () => { setAdding(false); setDesc(""); setResp(""); setDue(""); }); }}>
          <textarea aria-label="Tiltak" rows={2} autoFocus className={cn(inputClass, "h-auto py-2")} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Hva skal gjøres?" />
          <div className="grid gap-2 sm:grid-cols-2">
            <select aria-label="Ansvarlig" className={inputClass} value={resp} onChange={(e) => setResp(e.target.value)}>
              <option value="">Ansvarlig</option>
              {ctx.employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
            <input aria-label="Frist" type="date" className={inputClass} value={due} onChange={(e) => setDue(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" onClick={() => setAdding(false)}>Avbryt</Button>
            <Button type="submit" variant="primary" disabled={pending || !desc.trim()}>Legg til</Button>
          </div>
        </form>
      )}
    </section>
  );
}

function Timeline({ data, canComment, pending, run }: { data: DeviationDetail; canComment: boolean; pending: boolean; run: Run }) {
  const [text, setText] = useState("");
  return (
    <section>
      <h3 className="mb-2 text-sm font-semibold">Historikk</h3>
      <ol className="space-y-3 border-l border-line pl-4">
        {data.events.map((e) => (
          <li key={e.id} className="relative text-sm">
            <span className="absolute top-1.5 -left-[21px] size-2.5 rounded-full border-2 border-card bg-muted" />
            <p className="text-[12px] text-muted">{ikDateTime(e.created_at)} · {data.names[e.created_by ?? ""] ?? "System"}</p>
            {e.kind === "status" ? (
              <p>
                {e.from_status ? <>Status endret fra <b>{STATUS[e.from_status as IkStatus].label}</b> til <b>{STATUS[e.to_status as IkStatus].label}</b></> : e.body}
                {e.from_status && e.body && <span className="block text-muted">«{e.body}»</span>}
              </p>
            ) : (
              <p className="flex gap-1.5 whitespace-pre-wrap"><MessageSquare className="mt-0.5 size-3.5 shrink-0 text-muted" />{e.body}</p>
            )}
          </li>
        ))}
      </ol>
      {canComment && (
        <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); run(addDeviationComment(data.deviation.id, text), () => setText("")); }}>
          <input aria-label="Kommentar" className={inputClass} value={text} onChange={(e) => setText(e.target.value)} placeholder="Skriv en kommentar …" maxLength={2000} />
          <Button type="submit" disabled={pending || !text.trim()}>Send</Button>
        </form>
      )}
    </section>
  );
}

function CloseModal({ open, onClose, onConfirm, pending }: { open: boolean; onClose: () => void; onConfirm: (c: string) => void; pending: boolean }) {
  const [c, setC] = useState("");
  return (
    <Modal open={open} onClose={onClose} title="Lukk avvik">
      <label htmlFor="close-c" className={label}>Hva er gjort, og er det fulgt opp?</label>
      <textarea id="close-c" rows={3} className={cn(inputClass, "h-auto py-2")} value={c} onChange={(e) => setC(e.target.value)} maxLength={2000} />
      <div className="mt-5 flex justify-end gap-2">
        <Button onClick={onClose}>Avbryt</Button>
        <Button variant="primary" disabled={pending || !c.trim()} onClick={() => onConfirm(c)}>{pending && <Loader2 className="size-4 animate-spin" />} Lukk avvik</Button>
      </div>
    </Modal>
  );
}
