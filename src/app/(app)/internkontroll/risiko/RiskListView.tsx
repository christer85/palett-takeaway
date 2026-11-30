"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Grid3X3, Loader2, Plus } from "lucide-react";
import { CATEGORY, RISK, ikDate, riskLevel, type IkCategory } from "@/lib/ik";
import { addDays, osloDateString } from "@/lib/format";
import { PageHeader } from "@/components/shell/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { saveAssessment } from "./actions";

type A = { id: string; title: string; area: string | null; category: IkCategory; next_review_on: string | null; reviewed_on: string | null; approved_at: string | null; counts: { lav: number; middels: number; hoy: number }; max: number };

const TEMPLATES = [
  { title: "Kjøkken – arbeidsmiljø", area: "Kjøkken", category: "hms" as const },
  { title: "Mattrygghet og HACCP", area: "Kjøkken og lager", category: "mattrygghet" as const },
  { title: "Brann og rømning", area: "Hele lokalet", category: "hms" as const },
  { title: "Levering og sjåfører", area: "Levering", category: "hms" as const },
];

export function RiskListView({ crumbs, isManager, assessments }: { crumbs: string[]; isManager: boolean; assessments: A[] }) {
  const [creating, setCreating] = useState(false);
  const today = osloDateString();
  return (
    <>
      <PageHeader crumbs={crumbs} actions={isManager && <Button variant="primary" onClick={() => setCreating(true)}><Plus className="size-4" /> Ny risikoanalyse</Button>} />
      <div className="space-y-4 p-4 sm:p-6 lg:p-8">
        {assessments.length === 0 ? (
          <Card className="p-0">
            <EmptyState icon={Grid3X3} title="Ingen risikoanalyser ennå"
              text="En risikoanalyse viser hva som kan gå galt, hvor sannsynlig og alvorlig det er, og hva dere gjør med det."
              action={isManager && <Button variant="primary" onClick={() => setCreating(true)}><Plus className="size-4" /> Ny risikoanalyse</Button>} />
          </Card>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {assessments.map((a) => {
              const due = a.next_review_on && a.next_review_on <= today;
              const soon = a.next_review_on && !due && a.next_review_on <= addDays(today, 30);
              const lvl = a.max ? riskLevel(a.max) : null;
              return (
                <Link key={a.id} href={`/internkontroll/risiko/${a.id}`} className="rounded-[var(--radius-card)] border border-line bg-card p-4 hover:bg-card-muted/50">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold">{a.title}</p>
                      <p className="text-[12px] text-muted">{CATEGORY[a.category]}{a.area && ` · ${a.area}`}</p>
                    </div>
                    {lvl && <Badge tone={RISK[lvl].tone}>Høyeste: {RISK[lvl].label}</Badge>}
                  </div>
                  <div className="mt-3 flex gap-1.5 text-[12px]">
                    {(["hoy", "middels", "lav"] as const).map((l) => (
                      <span key={l} className={cn("rounded-lg px-2 py-1 font-medium tabular-nums", a.counts[l] ? RISK[l].cell : "bg-card-muted text-muted")}>
                        {a.counts[l]} {RISK[l].label.toLowerCase()}
                      </span>
                    ))}
                  </div>
                  <p className={cn("mt-3 flex items-center gap-1.5 text-[12px]", due ? "font-medium text-crit-fg" : soon ? "text-warn-fg" : "text-muted")}>
                    {due ? <AlertTriangle className="size-3.5" /> : a.approved_at ? <CheckCircle2 className="size-3.5 text-ok-fg" /> : null}
                    {due ? `Revisjon forfalt ${ikDate(a.next_review_on)}` : a.next_review_on ? `Neste revisjon ${ikDate(a.next_review_on)}` : "Ingen revisjonsdato"}
                    {!a.approved_at && !due && " · ikke godkjent"}
                  </p>
                </Link>
              );
            })}
          </div>
        )}
      </div>
      {creating && <NewAssessment onClose={() => setCreating(false)} />}
    </>
  );
}

function NewAssessment({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [area, setArea] = useState("");
  const [category, setCategory] = useState<IkCategory>("hms");
  const [pending, start] = useTransition();
  return (
    <Modal open onClose={onClose} title="Ny risikoanalyse">
      <form className="space-y-4" onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await saveAssessment({ title, area, category, description: "", next_review_on: null });
          toast(r.message, r.ok ? "ok" : "error");
          if (r.ok && r.id) router.push(`/internkontroll/risiko/${r.id}`);
        });
      }}>
        <div className="flex flex-wrap gap-1.5">
          {TEMPLATES.map((t) => (
            <button type="button" key={t.title} onClick={() => { setTitle(t.title); setArea(t.area); setCategory(t.category); }}
              className="rounded-full border border-line px-3 py-1 text-[12px] hover:bg-card-muted">{t.title}</button>
          ))}
        </div>
        <div>
          <label htmlFor="ra-title" className="mb-1.5 block text-sm font-medium">Tittel</label>
          <input id="ra-title" className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} autoFocus />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="ra-area" className="mb-1.5 block text-sm font-medium">Område</label>
            <input id="ra-area" className={inputClass} value={area} onChange={(e) => setArea(e.target.value)} maxLength={200} />
          </div>
          <div>
            <label htmlFor="ra-cat" className="mb-1.5 block text-sm font-medium">Kategori</label>
            <select id="ra-cat" className={inputClass} value={category} onChange={(e) => setCategory(e.target.value as IkCategory)}>
              {(Object.keys(CATEGORY) as IkCategory[]).map((c) => <option key={c} value={c}>{CATEGORY[c]}</option>)}
            </select>
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" onClick={onClose}>Avbryt</Button>
          <Button type="submit" variant="primary" disabled={pending || !title.trim()}>{pending && <Loader2 className="size-4 animate-spin" />} Opprett</Button>
        </div>
      </form>
    </Modal>
  );
}
