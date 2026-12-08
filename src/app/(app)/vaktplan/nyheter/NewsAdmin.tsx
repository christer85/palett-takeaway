"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Megaphone, Pin, Plus, Trash2 } from "lucide-react";
import type { StaffContext } from "@/lib/data/staff";
import { formatDayLong } from "@/lib/format";
import { PageHeader } from "@/components/shell/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { Switch } from "@/components/ui/Switch";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { deleteNews, saveNews } from "../admin-actions";

type News = { id: string; title: string; body: string; department_id: string | null; is_pinned: boolean; published_at: string };

export function NewsAdmin({ crumbs, ctx, news, reads }: { crumbs: string[]; ctx: StaffContext; news: News[]; reads: { news_id: string; user_id: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [edit, setEdit] = useState<Partial<News> | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  // Mottakere: aktive ansatte med innlogging, i avdelingen (eller alle)
  const audience = (n: News) => ctx.employees.filter((e) => e.is_active && e.user_id && (!n.department_id || e.departments.includes(n.department_id)));
  const dep = (id: string | null) => (id ? ctx.departments.find((d) => d.id === id)?.name : "Alle");
  const run = (fn: () => Promise<{ ok: boolean; message?: string }>) => start(async () => { const r = await fn(); toast(r.message ?? "", r.ok ? "ok" : "error"); if (r.ok) { setEdit(null); router.refresh(); } });

  return (
    <>
      <PageHeader crumbs={crumbs} actions={ctx.canPlan && <Button variant="primary" onClick={() => setEdit({ title: "", body: "", department_id: null, is_pinned: false })}><Plus className="size-4" /> Ny nyhet</Button>} />
      <div className="mx-auto w-full max-w-3xl space-y-3 p-4 sm:p-6 lg:p-8">
        {news.length === 0 ? (
          <Card className="p-0"><EmptyState icon={Megaphone} title="Ingen nyheter" text="Del beskjeder med de ansatte – de vises på Min side." /></Card>
        ) : (
          news.map((n) => (
            <Card key={n.id} className="p-5">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 font-semibold text-ink">{n.is_pinned && <Pin className="size-4 text-accent" />}{n.title}</p>
                  <p className="mt-1 text-sm whitespace-pre-line text-muted">{n.body}</p>
                  <p className="mt-2 flex items-center gap-2 text-[12px] text-muted"><Badge tone="off" dot={false}>{dep(n.department_id)}</Badge>{formatDayLong(new Date(n.published_at))}</p>
                  {ctx.canPlan && (() => {
                    const who = audience(n);
                    const readIds = new Set(reads.filter((r) => r.news_id === n.id).map((r) => r.user_id));
                    const done = who.filter((e) => readIds.has(e.user_id!));
                    const missing = who.filter((e) => !readIds.has(e.user_id!));
                    if (!who.length) return null;
                    return (
                      <div className="mt-2 text-[13px]">
                        <button type="button" onClick={() => setOpen(open === n.id ? null : n.id)} className="inline-flex items-center gap-1.5 font-medium text-ink hover:underline" aria-expanded={open === n.id}>
                          <Check className={cn("size-4", missing.length ? "text-muted" : "text-ok-fg")} />
                          Lest av {done.length} av {who.length}
                        </button>
                        {open === n.id && (
                          <div className="mt-1.5 space-y-1 text-muted">
                            {missing.length > 0 && <p><span className="font-medium text-warn-fg">Ikke lest:</span> {missing.map((e) => e.name).join(", ")}</p>}
                            {done.length > 0 && <p><span className="font-medium text-ok-fg">Lest:</span> {done.map((e) => e.name).join(", ")}</p>}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
                {ctx.canPlan && (
                  <div className="flex gap-1">
                    <Button variant="ghost" className="h-8 px-2.5 text-[13px]" onClick={() => setEdit(n)}>Endre</Button>
                    <button className="rounded-lg p-1.5 text-muted hover:text-crit-fg" onClick={() => run(() => deleteNews(n.id))} aria-label="Slett"><Trash2 className="size-4" /></button>
                  </div>
                )}
              </div>
            </Card>
          ))
        )}
      </div>
      {edit && (
        <Modal open onClose={() => setEdit(null)} title={edit.id ? "Endre nyhet" : "Ny nyhet"}>
          <div className="space-y-3">
            <input aria-label="Tittel" className={inputClass} placeholder="Tittel" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} />
            <textarea aria-label="Tekst" rows={5} className={cn(inputClass, "h-auto resize-none py-2.5")} placeholder="Hva skal de ansatte vite?" value={edit.body} onChange={(e) => setEdit({ ...edit, body: e.target.value })} />
            <select aria-label="Mottakere" className={inputClass} value={edit.department_id ?? ""} onChange={(e) => setEdit({ ...edit, department_id: e.target.value || null })}>
              <option value="">Alle ansatte</option>
              {ctx.departments.filter((d) => ctx.managedDepartments.includes(d.id)).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            <Switch checked={!!edit.is_pinned} onChange={(x) => setEdit({ ...edit, is_pinned: x })} label="Fest øverst" />
            {!edit.id && <p className="text-[12px] text-muted">Ansatte med varsler slått på får beskjed.</p>}
            <div className="flex justify-end gap-2 pt-2">
              <Button onClick={() => setEdit(null)}>Avbryt</Button>
              <Button variant="primary" disabled={pending} onClick={() => run(() => saveNews({ id: edit.id, title: edit.title ?? "", body: edit.body ?? "", department_id: edit.department_id ?? null, is_pinned: !!edit.is_pinned }))}>Publiser</Button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
