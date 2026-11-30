"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, GraduationCap, Loader2, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { ikDate } from "@/lib/ik";
import { addDays } from "@/lib/format";
import type { IkContext } from "@/lib/data/ik";
import { PageHeader } from "@/components/shell/PageHeader";
import { Badge, type Tone } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { Sheet } from "@/components/ui/Sheet";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { archiveCertification, saveCertification } from "./actions";

type Cert = { id: string; employee_id: string; title: string; issuer: string | null; taken_on: string | null; expires_on: string | null; note: string | null };
const COMMON = ["Hygienekurs (mattrygghet)", "Allergenkurs", "Førstehjelp", "Brannvern", "Verneombudskurs (40 t)", "HMS-opplæring for leder", "Ansvarlig vertskap / skjenking"];

function status(c: Cert, today: string): { label: string; tone: Tone; rank: number } {
  if (!c.expires_on) return { label: "Gyldig", tone: "ok", rank: 3 };
  if (c.expires_on < today) return { label: "Utløpt", tone: "crit", rank: 0 };
  if (c.expires_on <= addDays(today, 30)) return { label: "Utløper snart", tone: "warn", rank: 1 };
  if (c.expires_on <= addDays(today, 90)) return { label: "Utløper innen 3 mnd", tone: "warn", rank: 2 };
  return { label: "Gyldig", tone: "ok", rank: 3 };
}

export function CompetenceView({ crumbs, isManager, employees, certs, today, hasEmployeeCard }: {
  crumbs: string[]; isManager: boolean; employees: IkContext["employees"]; certs: Cert[]; today: string; hasEmployeeCard: boolean;
}) {
  const [edit, setEdit] = useState<{ cert: Cert | null; employeeId: string } | null>(null);
  const [q, setQ] = useState("");
  const [onlyIssues, setOnlyIssues] = useState(false);

  const attention = certs.filter((c) => status(c, today).rank <= 1);
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return employees
      .map((e) => ({ e, list: certs.filter((c) => c.employee_id === e.id).sort((a, b) => status(a, today).rank - status(b, today).rank) }))
      .filter(({ e, list }) => (!s || `${e.name} ${list.map((c) => c.title).join(" ")}`.toLowerCase().includes(s)) && (!onlyIssues || list.some((c) => status(c, today).rank <= 1)));
  }, [employees, certs, q, onlyIssues, today]);

  if (!isManager && !hasEmployeeCard) {
    return (
      <>
        <PageHeader crumbs={crumbs} />
        <div className="p-4 sm:p-6 lg:p-8"><Card className="p-0"><EmptyState icon={GraduationCap} title="Ingen medarbeiderkort" text="Kurs og sertifikater registreres på medarbeiderkortet ditt. Spør en leder." /></Card></div>
      </>
    );
  }

  return (
    <>
      <PageHeader crumbs={crumbs} actions={isManager && <Button variant="primary" onClick={() => setEdit({ cert: null, employeeId: "" })}><Plus className="size-4" /> Registrer kurs</Button>} />
      <div className="space-y-4 p-4 sm:p-6 lg:p-8">
        {attention.length > 0 && (
          <div className="flex items-start gap-2 rounded-2xl bg-warn-bg p-4 text-sm text-warn-fg">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <p>{attention.length} {attention.length === 1 ? "kurs er utløpt eller utløper" : "kurs er utløpt eller utløper"} innen 30 dager.{isManager && " Avtal nytt kurs i god tid."}</p>
          </div>
        )}
        {isManager && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
              <input type="search" aria-label="Søk" className={cn(inputClass, "h-9 w-56 pl-9 text-[13px]")} placeholder="Søk navn eller kurs" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <label className="flex items-center gap-2 text-[13px]">
              <input type="checkbox" className="accent-[var(--accent)]" checked={onlyIssues} onChange={(e) => setOnlyIssues(e.target.checked)} /> Bare utløpt / utløper snart
            </label>
          </div>
        )}

        <div className="space-y-3">
          {rows.map(({ e, list }) => (
            <Card key={e.id} className="p-0">
              <div className="flex items-center gap-3 border-b border-line px-4 py-3">
                <p className="flex-1 font-medium">{e.name}</p>
                {isManager && <Button variant="ghost" className="h-8 px-2 text-[13px]" onClick={() => setEdit({ cert: null, employeeId: e.id })}><Plus className="size-4" /> Legg til</Button>}
              </div>
              {list.length === 0 ? <p className="px-4 py-3 text-sm text-muted">Ingen kurs registrert.</p> : (
                <ul className="divide-y divide-line">
                  {list.map((c) => {
                    const s = status(c, today);
                    return (
                      <li key={c.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                        <div className="min-w-0 flex-1">
                          <p>{c.title}</p>
                          <p className="text-[12px] text-muted">{[c.issuer, c.taken_on && `tatt ${ikDate(c.taken_on)}`, c.expires_on ? `utløper ${ikDate(c.expires_on)}` : "utløper ikke"].filter(Boolean).join(" · ")}</p>
                        </div>
                        <Badge tone={s.tone}>{s.label}</Badge>
                        {isManager && <Button variant="ghost" className="px-2" aria-label={`Rediger ${c.title}`} onClick={() => setEdit({ cert: c, employeeId: c.employee_id })}><Pencil className="size-4" /></Button>}
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          ))}
          {rows.length === 0 && <Card className="p-0"><EmptyState icon={GraduationCap} title="Ingen treff" text="Prøv et annet søk." /></Card>}
        </div>
      </div>
      {edit && <CertSheet cert={edit.cert} employeeId={edit.employeeId} employees={employees} onClose={() => setEdit(null)} />}
    </>
  );
}

function CertSheet({ cert, employeeId, employees, onClose }: { cert: Cert | null; employeeId: string; employees: IkContext["employees"]; onClose: () => void }) {
  const router = useRouter();
  const [emp, setEmp] = useState(employeeId);
  const [title, setTitle] = useState(cert?.title ?? "");
  const [issuer, setIssuer] = useState(cert?.issuer ?? "");
  const [taken, setTaken] = useState(cert?.taken_on ?? "");
  const [expires, setExpires] = useState(cert?.expires_on ?? "");
  const [note, setNote] = useState(cert?.note ?? "");
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  const label = "mb-1.5 block text-sm font-medium";
  const done = (r: { ok: boolean; message: string }) => { toast(r.message, r.ok ? "ok" : "error"); if (r.ok) { router.refresh(); onClose(); } };

  return (
    <Sheet open onClose={onClose} title={cert ? "Rediger kurs" : "Registrer kurs eller sertifikat"}
      footer={<>
        {cert && <Button variant="ghost" className="text-crit-fg" onClick={() => setConfirm(true)}><Trash2 className="size-4" /> Fjern</Button>}
        <Button className="ml-auto" onClick={onClose}>Avbryt</Button>
        <Button variant="primary" disabled={pending}
          onClick={() => start(async () => done(await saveCertification({ id: cert?.id, employee_id: emp, title, issuer, taken_on: taken || null, expires_on: expires || null, note })))}>
          {pending && <Loader2 className="size-4 animate-spin" />} Lagre
        </Button>
      </>}>
      <div className="space-y-4">
        <div>
          <label htmlFor="c-emp" className={label}>Medarbeider</label>
          <select id="c-emp" className={inputClass} value={emp} onChange={(e) => setEmp(e.target.value)} disabled={!!cert}>
            <option value="">Velg</option>
            {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="c-title" className={label}>Kurs eller sertifikat</label>
          <input id="c-title" list="c-common" className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
          <datalist id="c-common">{COMMON.map((c) => <option key={c} value={c} />)}</datalist>
        </div>
        <div>
          <label htmlFor="c-issuer" className={label}>Kursholder</label>
          <input id="c-issuer" className={inputClass} value={issuer} onChange={(e) => setIssuer(e.target.value)} maxLength={200} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="c-taken" className={label}>Tatt</label>
            <input id="c-taken" type="date" className={inputClass} value={taken} onChange={(e) => setTaken(e.target.value)} />
          </div>
          <div>
            <label htmlFor="c-exp" className={label}>Utløper</label>
            <input id="c-exp" type="date" className={inputClass} value={expires} onChange={(e) => setExpires(e.target.value)} />
          </div>
        </div>
        {taken && !expires && (
          <div className="flex flex-wrap gap-1.5 text-[12px]">
            <span className="text-muted">Gyldig i</span>
            {[1, 2, 3, 5].map((y) => (
              <button type="button" key={y} className="rounded-full border border-line px-2.5 py-0.5 hover:bg-card-muted" onClick={() => setExpires(addDays(taken, Math.round(y * 365.25)))}>{y} år</button>
            ))}
          </div>
        )}
        <div>
          <label htmlFor="c-note" className={label}>Merknad</label>
          <input id="c-note" className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} />
        </div>
        <p className="text-[12px] text-muted">Kurs og sertifikater er personopplysninger. Ansatte ser bare sine egne.</p>
      </div>
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Fjerne kurset?">
        <p className="text-sm text-muted">Kurset flyttes til arkivet.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={() => setConfirm(false)}>Avbryt</Button>
          <Button variant="primary" className="bg-crit-fg hover:bg-crit-fg/90" disabled={pending} onClick={() => start(async () => done(await archiveCertification(cert!.id)))}>Fjern</Button>
        </div>
      </Modal>
    </Sheet>
  );
}
