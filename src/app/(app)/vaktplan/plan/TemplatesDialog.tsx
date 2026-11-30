"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LayoutTemplate, Trash2 } from "lucide-react";
import type { WeekData } from "@/lib/data/staff";
import { weekLabel } from "@/lib/period";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { toast } from "@/components/ui/Toast";
import { inputClass } from "@/components/forms/Field";
import { applyTemplate, deleteTemplate, saveTemplate } from "../actions";

export function TemplatesDialog({ templates, monday, departmentId, onClose }: { templates: WeekData["templates"]; monday: string; departmentId: string | null; onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [withEmployees, setWithEmployees] = useState(true);
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; message?: string }>, close = true) =>
    start(async () => {
      const r = await fn();
      toast(r.message ?? "", r.ok ? "ok" : "error");
      if (r.ok) {
        router.refresh();
        if (close) onClose();
      }
    });

  return (
    <Modal open onClose={onClose} title="Ukemaler">
      <div className="space-y-5">
        <section>
          <h3 className="mb-2 text-sm font-medium text-ink">Bruk en mal på {weekLabel(monday)}</h3>
          {templates.length === 0 ? (
            <p className="text-sm text-muted">Ingen maler ennå. Lagre en uke som mal nedenfor.</p>
          ) : (
            <ul className="divide-y divide-line rounded-xl border border-line">
              {templates.map((t) => (
                <li key={t.id} className="flex items-center gap-2 px-3 py-2.5 text-sm">
                  <LayoutTemplate className="size-4 text-muted" />
                  <span className="flex-1 text-ink">{t.name} <span className="text-muted">· {(t.shifts as unknown[]).length} vakter</span></span>
                  <Button className="h-8 px-3 text-[13px]" disabled={pending} onClick={() => run(() => applyTemplate(t.id, monday, withEmployees))}>Bruk</Button>
                  <button className="rounded-lg p-1.5 text-muted hover:text-crit-fg" aria-label={`Slett ${t.name}`} onClick={() => run(() => deleteTemplate(t.id), false)}>
                    <Trash2 className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <label className="mt-2 flex items-center gap-2 text-[13px] text-muted">
            <input type="checkbox" checked={withEmployees} onChange={(e) => setWithEmployees(e.target.checked)} className="accent-[var(--accent)]" />
            Ta med hvem som jobber (ellers blir alle vaktene ledige)
          </label>
        </section>
        <section className="border-t border-line pt-4">
          <h3 className="mb-2 text-sm font-medium text-ink">Lagre denne uka som mal</h3>
          <div className="flex gap-2">
            <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="F.eks. «Vanlig uke, vinter»" aria-label="Navn på malen" />
            <Button variant="primary" disabled={pending || !name.trim()} onClick={() => run(() => saveTemplate(name, monday, departmentId))}>Lagre</Button>
          </div>
        </section>
      </div>
    </Modal>
  );
}
