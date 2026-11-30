"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, ListChecks, Loader2, Plus } from "lucide-react";
import { PageHeader } from "@/components/shell/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button, buttonClass } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { toast } from "@/components/ui/Toast";
import { inputClass } from "@/components/forms/Field";
import { ikDate, ikDateTime } from "@/lib/ik";
import { startCount } from "../actions";

type CountRow = { id: string; status: string; title: string | null; category: string | null; created_at: string; finished_at: string | null; by: string; total: number; counted: number; deviations: number };

const STATUS: Record<string, { tone: "warn" | "ok" | "off"; label: string }> = {
  pagar: { tone: "warn", label: "Pågår" },
  fullfort: { tone: "ok", label: "Fullført" },
  forkastet: { tone: "off", label: "Forkastet" },
};

export function CountsView({ crumbs, categories, counts }: { crumbs: string[]; categories: { id: string; name: string }[]; counts: CountRow[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [pending, start] = useTransition();
  const ongoing = counts.find((c) => c.status === "pagar");

  function create() {
    start(async () => {
      const r = await startCount({ title: title || (category ? `Telling ${categories.find((c) => c.id === category)?.name}` : "Full varetelling"), category_id: category || null });
      if (!r.ok) {
        toast(r.message ?? "Kunne ikke starte.", "error");
        if (r.id) router.push(`/lager/telling/${r.id}`);
        return;
      }
      router.push(`/lager/telling/${r.id}`);
    });
  }

  return (
    <>
      <PageHeader
        crumbs={crumbs}
        actions={
          ongoing ? (
            <Link href={`/lager/telling/${ongoing.id}`} className={buttonClass("primary")}><ListChecks className="size-4" /> Fortsett telling</Link>
          ) : (
            <Button variant="primary" onClick={() => setOpen(true)}><Plus className="size-4" /> Ny telling</Button>
          )
        }
      />
      <div className="mx-auto w-full max-w-4xl space-y-4 p-4 sm:p-6 lg:p-8">
        {counts.length === 0 ? (
          <Card className="p-0">
            <EmptyState
              icon={ListChecks}
              title="Ingen tellinger ennå"
              text="Gå gjennom lageret og før opp faktisk antall. Avvik mot systemet blir justeringer automatisk."
              action={<Button variant="primary" onClick={() => setOpen(true)}><Plus className="size-4" /> Start første telling</Button>}
            />
          </Card>
        ) : (
          <Card className="p-0">
            <ul className="divide-y divide-line">
              {counts.map((c) => {
                const s = STATUS[c.status];
                return (
                  <li key={c.id}>
                    <Link href={`/lager/telling/${c.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-card-muted/60">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-ink">{c.title ?? "Varetelling"}</p>
                        <p className="text-[13px] text-muted">
                          {c.status === "fullfort" && c.finished_at ? `Fullført ${ikDateTime(c.finished_at)}` : `Startet ${ikDate(c.created_at)}`} · {c.by}
                          {" · "}
                          {c.status === "pagar" ? `${c.counted} av ${c.total} talt` : c.status === "fullfort" ? `${c.counted} talt, ${c.deviations} avvik` : `${c.total} varer`}
                        </p>
                      </div>
                      <Badge tone={s.tone}>{s.label}</Badge>
                      <ChevronRight className="size-4 text-muted" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Card>
        )}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Ny varetelling">
        <div className="space-y-4">
          <div>
            <label htmlFor="ct-cat" className="mb-1.5 block text-sm font-medium text-ink">Hva skal telles?</label>
            <select id="ct-cat" className={inputClass} value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">Alle aktive varer</option>
              {categories.map((c) => <option key={c.id} value={c.id}>Bare {c.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="ct-title" className="mb-1.5 block text-sm font-medium text-ink">Navn (valgfritt)</label>
            <input id="ct-title" className={inputClass} placeholder="F.eks. Månedstelling desember" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <p className="text-[13px] text-muted">Antallene lagres fortløpende, så flere kan telle samtidig på hver sin telefon. Varer du ikke teller, blir ikke endret.</p>
          <div className="flex justify-end gap-2">
            <Button onClick={() => setOpen(false)}>Avbryt</Button>
            <Button variant="primary" onClick={create} disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />} Start telling</Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
