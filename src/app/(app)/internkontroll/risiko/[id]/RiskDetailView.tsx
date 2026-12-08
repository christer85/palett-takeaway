"use client";

import { Fragment, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Circle, Loader2, Pencil, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { CATEGORY, CONSEQUENCE, PROBABILITY, RISK, ikDate, riskLevel, type IkCategory, type IkRiskLevel } from "@/lib/ik";
import { osloDateString } from "@/lib/format";
import type { IkContext } from "@/lib/data/ik";
import type { Database } from "@/lib/supabase/database.types";
import { PageHeader } from "@/components/shell/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { Sheet } from "@/components/ui/Sheet";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { RiskFiles, type RiskFile } from "./RiskFiles";
import { addRiskAction, approveAssessment, archiveAssessment, archiveRiskItem, saveAssessment, saveRiskItem, setRiskActionDone } from "../actions";

type Assessment = Database["public"]["Tables"]["ik_risk_assessments"]["Row"];
type Action = { id: string; description: string; responsible_id: string | null; due_date: string | null; done_at: string | null };
type Item = { id: string; hazard: string; consequence_text: string | null; existing_measures: string | null; probability: number; consequence: number; score: number; level: IkRiskLevel; actions: Action[] };
type Run = (p: Promise<{ ok: boolean; message: string; id?: string }>, after?: () => void) => void;

export function RiskDetailView({ crumbs, isManager, locationId, files, employees, assessment: a, approvedBy, items }: {
  crumbs: string[]; isManager: boolean; locationId: string; files: RiskFile[]; employees: IkContext["employees"]; assessment: Assessment; approvedBy: string | null; items: Item[];
}) {
  const router = useRouter();
  const [editItem, setEditItem] = useState<Item | "new" | null>(null);
  const [editHead, setEditHead] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [highlight, setHighlight] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const today = osloDateString();
  const due = !!a.next_review_on && a.next_review_on <= today;

  const run: Run = (p, after) =>
    start(async () => {
      const r = await p;
      toast(r.message, r.ok ? "ok" : "error");
      if (r.ok) { after?.(); router.refresh(); }
    });

  return (
    <>
      <PageHeader crumbs={crumbs}
        status={a.approved_at ? <Badge tone="ok" dot>Godkjent</Badge> : <Badge tone="warn" dot>Ikke godkjent</Badge>}
        actions={isManager && (
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setEditHead(true)}><Pencil className="size-4" /> Rediger</Button>
            <Button variant="primary" disabled={pending || items.length === 0} onClick={() => run(approveAssessment(a.id))}>
              <ShieldCheck className="size-4" /> {a.approved_at ? "Godkjenn på nytt" : "Godkjenn"}
            </Button>
          </div>
        )} />
      <div className="space-y-6 p-4 sm:p-6 lg:p-8">
        <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted">
          <span>{CATEGORY[a.category as IkCategory]}{a.area && ` · ${a.area}`}</span>
          <span>Gjennomgått: {ikDate(a.reviewed_on)}</span>
          <span className={cn(due && "font-medium text-crit-fg")}>Neste revisjon: {ikDate(a.next_review_on)}{due && " (forfalt)"}</span>
          {a.approved_at && <span>Godkjent {ikDate(a.approved_at)}{approvedBy && ` av ${approvedBy}`}</span>}
        </div>
        {a.description && <p className="max-w-3xl text-sm whitespace-pre-wrap">{a.description}</p>}

        <RiskFiles locationId={locationId} assessmentId={a.id} files={files} isManager={isManager} />

        <div className="grid gap-6 xl:grid-cols-[auto_1fr]">
          <Card className="self-start">
            <CardTitle>Risikomatrise</CardTitle>
            <Matrix items={items} highlight={highlight} onPick={setHighlight} />
          </Card>

          <Card className="p-0">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <CardTitle>Farer ({items.length})</CardTitle>
              {isManager && <Button onClick={() => setEditItem("new")}><Plus className="size-4" /> Ny fare</Button>}
            </div>
            {items.length === 0 ? (
              <p className="px-4 py-6 text-sm text-muted">Ingen farer registrert. Tenk på hva som kan skade ansatte, gjester eller maten.</p>
            ) : (
              <ul className="divide-y divide-line">
                {items.map((i) => (
                  <li key={i.id} className={cn("px-4 py-3 transition-colors", highlight === `${i.probability}-${i.consequence}` && "bg-accent/5")}>
                    <div className="flex items-start gap-3">
                      <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl text-sm font-semibold tabular-nums", RISK[i.level].cell)}>{i.score}</span>
                      <div className="min-w-0 flex-1 text-sm">
                        <p className="font-medium">{i.hazard}</p>
                        <p className="text-[12px] text-muted">Sannsynlighet {i.probability} · Konsekvens {i.consequence} · {RISK[i.level].label} risiko</p>
                        {i.consequence_text && <p className="mt-1"><span className="text-muted">Konsekvens: </span>{i.consequence_text}</p>}
                        {i.existing_measures && <p className="mt-0.5"><span className="text-muted">Tiltak i dag: </span>{i.existing_measures}</p>}
                        <Actions item={i} employees={employees} isManager={isManager} pending={pending} run={run} />
                      </div>
                      {isManager && <Button variant="ghost" className="px-2" aria-label="Rediger fare" onClick={() => setEditItem(i)}><Pencil className="size-4" /></Button>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        {isManager && (
          <Button variant="ghost" className="text-crit-fg" onClick={() => setConfirmDelete(true)}><Trash2 className="size-4" /> Slett risikoanalysen</Button>
        )}
      </div>

      {editItem && <ItemSheet assessmentId={a.id} item={editItem === "new" ? null : editItem} onClose={() => setEditItem(null)} run={run} pending={pending} />}
      {editHead && <HeadModal a={a} onClose={() => setEditHead(false)} run={run} pending={pending} />}
      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Slette risikoanalysen?">
        <p className="text-sm text-muted">Analysen flyttes til arkivet. Den kan gjenopprettes senere.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={() => setConfirmDelete(false)}>Avbryt</Button>
          <Button variant="primary" className="bg-crit-fg hover:bg-crit-fg/90" disabled={pending}
            onClick={() => run(archiveAssessment(a.id), () => router.push("/internkontroll/risiko"))}>Slett</Button>
        </div>
      </Modal>
    </>
  );
}

/** 5×5-matrise: sannsynlighet loddrett (5 øverst), konsekvens vannrett. */
function Matrix({ items, highlight, onPick }: { items: Item[]; highlight: string | null; onPick: (k: string | null) => void }) {
  const count = (p: number, k: number) => items.filter((i) => i.probability === p && i.consequence === k).length;
  return (
    <div className="mt-4">
      <div className="grid grid-cols-[auto_repeat(5,minmax(2.75rem,3.5rem))] gap-1 text-center">
        {[5, 4, 3, 2, 1].map((p) => (
          <Fragment key={p}>
            <span className="flex items-center justify-end pr-2 text-[11px] text-muted" title={PROBABILITY[p]}>{p}</span>
            {[1, 2, 3, 4, 5].map((k) => {
              const n = count(p, k);
              const key = `${p}-${k}`;
              return (
                <button key={key} type="button" title={`${PROBABILITY[p]} × ${CONSEQUENCE[k]} = ${p * k}`}
                  onClick={() => onPick(highlight === key ? null : key)}
                  className={cn("flex aspect-square items-center justify-center rounded-lg text-sm font-semibold tabular-nums",
                    RISK[riskLevel(p * k)].cell, highlight === key && "ring-2 ring-ink", n === 0 && "opacity-60")}>
                  {n || ""}
                </button>
              );
            })}
          </Fragment>
        ))}
        <span />
        {[1, 2, 3, 4, 5].map((k) => <span key={k} className="pt-1 text-[11px] text-muted" title={CONSEQUENCE[k]}>{k}</span>)}
      </div>
      <div className="mt-2 flex justify-between pl-6 text-[11px] text-muted"><span>↑ Sannsynlighet</span><span>Konsekvens →</span></div>
      <div className="mt-3 flex gap-3 text-[12px]">
        {(["lav", "middels", "hoy"] as const).map((l) => (
          <span key={l} className="flex items-center gap-1.5"><span className={cn("size-3 rounded", RISK[l].cell)} />{RISK[l].label}</span>
        ))}
      </div>
    </div>
  );
}

function Actions({ item, employees, isManager, pending, run }: { item: Item; employees: IkContext["employees"]; isManager: boolean; pending: boolean; run: Run }) {
  const [adding, setAdding] = useState(false);
  const [desc, setDesc] = useState("");
  const [resp, setResp] = useState("");
  const [due, setDue] = useState("");
  const today = osloDateString();
  if (!item.actions.length && !isManager) return null;
  return (
    <div className="mt-2">
      {item.actions.length > 0 && (
        <ul className="space-y-1">
          {item.actions.map((x) => (
            <li key={x.id} className="flex items-start gap-2">
              <button type="button" disabled={!isManager || pending} onClick={() => run(setRiskActionDone(x.id, !x.done_at))} aria-label={x.done_at ? "Marker som ikke utført" : "Marker som utført"} className="mt-0.5 disabled:cursor-default">
                {x.done_at ? <CheckCircle2 className="size-4 text-ok-fg" /> : <Circle className="size-4 text-muted" />}
              </button>
              <span className={cn("flex-1", x.done_at && "text-muted line-through")}>
                {x.description}
                <span className="text-[12px] text-muted">
                  {x.responsible_id && ` · ${employees.find((e) => e.id === x.responsible_id)?.name ?? ""}`}
                  {x.due_date && <span className={cn(!x.done_at && x.due_date < today && "text-crit-fg")}> · frist {ikDate(x.due_date)}</span>}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {isManager && !adding && <button className="mt-1 text-[13px] text-accent hover:underline" onClick={() => setAdding(true)}>+ Nytt tiltak</button>}
      {adding && (
        <form className="mt-2 space-y-2" onSubmit={(e) => { e.preventDefault(); run(addRiskAction(item.id, desc, resp || null, due || null), () => { setAdding(false); setDesc(""); setResp(""); setDue(""); }); }}>
          <input aria-label="Tiltak" autoFocus className={inputClass} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Hva skal gjøres for å redusere risikoen?" />
          <div className="flex flex-wrap gap-2">
            <select aria-label="Ansvarlig" className={cn(inputClass, "w-auto flex-1")} value={resp} onChange={(e) => setResp(e.target.value)}>
              <option value="">Ansvarlig</option>
              {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
            <input aria-label="Frist" type="date" className={cn(inputClass, "w-auto")} value={due} onChange={(e) => setDue(e.target.value)} />
            <Button type="button" onClick={() => setAdding(false)}>Avbryt</Button>
            <Button type="submit" variant="primary" disabled={pending || !desc.trim()}>Legg til</Button>
          </div>
        </form>
      )}
    </div>
  );
}

function Scale({ label, value, onChange, texts }: { label: string; value: number; onChange: (v: number) => void; texts: string[] }) {
  return (
    <div>
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      <div className="grid grid-cols-5 gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button type="button" key={n} aria-pressed={value === n} onClick={() => onChange(n)} title={texts[n]}
            className={cn("rounded-lg border py-2 text-sm font-semibold", value === n ? "border-accent bg-accent/10" : "border-line hover:bg-card-muted")}>{n}</button>
        ))}
      </div>
      <p className="mt-1 text-[12px] text-muted">{texts[value]}</p>
    </div>
  );
}

function ItemSheet({ assessmentId, item, onClose, run, pending }: { assessmentId: string; item: Item | null; onClose: () => void; run: Run; pending: boolean }) {
  const [hazard, setHazard] = useState(item?.hazard ?? "");
  const [cons, setCons] = useState(item?.consequence_text ?? "");
  const [measures, setMeasures] = useState(item?.existing_measures ?? "");
  const [p, setP] = useState(item?.probability ?? 3);
  const [k, setK] = useState(item?.consequence ?? 3);
  const [confirm, setConfirm] = useState(false);
  const lvl = riskLevel(p * k);
  const area = cn(inputClass, "h-auto py-2");
  return (
    <Sheet open onClose={onClose} title={item ? "Rediger fare" : "Ny fare"}
      footer={<>
        {item && <Button variant="ghost" className="text-crit-fg" onClick={() => setConfirm(true)}><Trash2 className="size-4" /> Fjern</Button>}
        <Button className="ml-auto" onClick={onClose}>Avbryt</Button>
        <Button variant="primary" disabled={pending || !hazard.trim()}
          onClick={() => run(saveRiskItem({ id: item?.id, assessment_id: assessmentId, hazard, consequence_text: cons, existing_measures: measures, probability: p, consequence: k }), onClose)}>
          {pending && <Loader2 className="size-4 animate-spin" />} Lagre
        </Button>
      </>}>
      <div className="space-y-5">
        <div>
          <label htmlFor="ri-h" className="mb-1.5 block text-sm font-medium">Fare / uønsket hendelse</label>
          <input id="ri-h" className={inputClass} value={hazard} onChange={(e) => setHazard(e.target.value)} maxLength={300} autoFocus placeholder="F.eks. «Kutt fra kniv eller mandolin»" />
        </div>
        <div>
          <label htmlFor="ri-c" className="mb-1.5 block text-sm font-medium">Mulig konsekvens</label>
          <textarea id="ri-c" rows={2} className={area} value={cons} onChange={(e) => setCons(e.target.value)} maxLength={1000} />
        </div>
        <Scale label="Sannsynlighet" value={p} onChange={setP} texts={PROBABILITY} />
        <Scale label="Konsekvens" value={k} onChange={setK} texts={CONSEQUENCE} />
        <div className={cn("flex items-center justify-between rounded-2xl p-4", RISK[lvl].cell)}>
          <span className="text-sm font-medium">Risiko: {RISK[lvl].label}</span>
          <span className="text-2xl font-semibold tabular-nums">{p * k}</span>
        </div>
        <div>
          <label htmlFor="ri-m" className="mb-1.5 block text-sm font-medium">Tiltak som allerede finnes</label>
          <textarea id="ri-m" rows={3} className={area} value={measures} onChange={(e) => setMeasures(e.target.value)} maxLength={2000} placeholder="F.eks. «Kuttsikre hansker, opplæring»" />
        </div>
        <p className="text-[12px] text-muted">Nye tiltak med ansvarlig og frist legger du til i listen etter at faren er lagret. Endringer gjør at analysen må godkjennes på nytt.</p>
      </div>
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Fjerne faren?">
        <p className="text-sm text-muted">Faren og tiltakene flyttes til arkivet.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={() => setConfirm(false)}>Avbryt</Button>
          <Button variant="primary" className="bg-crit-fg hover:bg-crit-fg/90" onClick={() => run(archiveRiskItem(item!.id, assessmentId), onClose)}>Fjern</Button>
        </div>
      </Modal>
    </Sheet>
  );
}

function HeadModal({ a, onClose, run, pending }: { a: Assessment; onClose: () => void; run: Run; pending: boolean }) {
  const [title, setTitle] = useState(a.title);
  const [area, setArea] = useState(a.area ?? "");
  const [category, setCategory] = useState<IkCategory>(a.category as IkCategory);
  const [description, setDescription] = useState(a.description ?? "");
  const [next, setNext] = useState(a.next_review_on ?? "");
  return (
    <Modal open onClose={onClose} title="Rediger risikoanalyse">
      <div className="space-y-3">
        <input aria-label="Tittel" className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
        <div className="grid grid-cols-2 gap-2">
          <input aria-label="Område" className={inputClass} value={area} onChange={(e) => setArea(e.target.value)} placeholder="Område" />
          <select aria-label="Kategori" className={inputClass} value={category} onChange={(e) => setCategory(e.target.value as IkCategory)}>
            {(Object.keys(CATEGORY) as IkCategory[]).map((c) => <option key={c} value={c}>{CATEGORY[c]}</option>)}
          </select>
        </div>
        <textarea aria-label="Beskrivelse" rows={3} className={cn(inputClass, "h-auto py-2")} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Hva dekker analysen?" />
        <div>
          <label htmlFor="ra-next" className="mb-1.5 block text-sm font-medium">Neste revisjon</label>
          <input id="ra-next" type="date" className={inputClass} value={next} onChange={(e) => setNext(e.target.value)} />
        </div>
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Avbryt</Button>
          <Button variant="primary" disabled={pending}
            onClick={() => run(saveAssessment({ id: a.id, title, area, category, description, next_review_on: next || null }), onClose)}>Lagre</Button>
        </div>
      </div>
    </Modal>
  );
}
