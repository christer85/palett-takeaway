"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, CheckCircle2, Loader2, Plus } from "lucide-react";
import { HANDBOOK_CATEGORY, ikDate } from "@/lib/ik";
import { PageHeader } from "@/components/shell/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { toast } from "@/components/ui/Toast";
import { inputClass } from "@/components/forms/Field";
import { createHandbook } from "./actions";

type Book = {
  id: string; title: string; category: string;
  current: { id: string; version_no: number; published_at: string | null; requires_ack: boolean } | null;
  hasDraft: boolean; ackedByMe: boolean; ackCount: number; userCount: number;
};

const SUGGESTIONS = [
  ["HMS-håndbok", "hms"], ["Hygienerutiner", "ikmat"], ["Allergenrutine", "ikmat"], ["Rengjøringsplan", "ikmat"],
  ["Brann og førstehjelp", "hms"], ["Personalhåndbok", "personal"],
] as const;

export function HandbookListView({ crumbs, isManager, books }: { crumbs: string[]; isManager: boolean; books: Book[] }) {
  const [creating, setCreating] = useState(false);
  const visible = isManager ? books : books.filter((b) => b.current);
  const toRead = visible.filter((b) => b.current?.requires_ack && !b.ackedByMe).length;
  return (
    <>
      <PageHeader crumbs={crumbs} actions={isManager && <Button variant="primary" onClick={() => setCreating(true)}><Plus className="size-4" /> Ny håndbok</Button>} />
      <div className="space-y-4 p-4 sm:p-6 lg:p-8">
        {toRead > 0 && <p className="rounded-2xl bg-warn-bg p-4 text-sm text-warn-fg">Du har {toRead} {toRead === 1 ? "håndbok" : "håndbøker"} som må leses og kvitteres.</p>}
        {visible.length === 0 ? (
          <Card className="p-0">
            <EmptyState icon={BookOpen} title="Ingen håndbøker" text={isManager ? "Samle rutiner og instrukser her, så alle har lest siste versjon." : "Ingen håndbøker er publisert ennå."}
              action={isManager && <Button variant="primary" onClick={() => setCreating(true)}><Plus className="size-4" /> Ny håndbok</Button>} />
          </Card>
        ) : (
          <Card className="p-0">
            <ul className="divide-y divide-line">
              {visible.map((b) => (
                <li key={b.id}>
                  <Link href={`/internkontroll/handboker/${b.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-card-muted/60">
                    <BookOpen className="size-5 shrink-0 text-muted" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{b.title}</span>
                      <span className="block text-[12px] text-muted">
                        {HANDBOOK_CATEGORY[b.category] ?? b.category}
                        {b.current ? ` · versjon ${b.current.version_no} · ${ikDate(b.current.published_at)}` : " · ikke publisert"}
                        {isManager && b.hasDraft && b.current && " · utkast til ny versjon"}
                      </span>
                    </span>
                    {isManager && b.current?.requires_ack && <span className="text-[12px] text-muted tabular-nums">{b.ackCount}/{b.userCount} har lest</span>}
                    {b.current?.requires_ack && (b.ackedByMe ? <Badge tone="ok"><CheckCircle2 className="size-3" /> Lest</Badge> : <Badge tone="warn">Må leses</Badge>)}
                    {!b.current && <Badge tone="off">Utkast</Badge>}
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
      {creating && <NewHandbook onClose={() => setCreating(false)} />}
    </>
  );
}

function NewHandbook({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("hms");
  const [pending, start] = useTransition();
  return (
    <Modal open onClose={onClose} title="Ny håndbok">
      <form className="space-y-4" onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await createHandbook(title, category);
          toast(r.message, r.ok ? "ok" : "error");
          if (r.ok && r.id) router.push(`/internkontroll/handboker/${r.id}?rediger=1`);
        });
      }}>
        <div className="flex flex-wrap gap-1.5">
          {SUGGESTIONS.map(([t, c]) => (
            <button type="button" key={t} onClick={() => { setTitle(t); setCategory(c); }} className="rounded-full border border-line px-3 py-1 text-[12px] hover:bg-card-muted">{t}</button>
          ))}
        </div>
        <div>
          <label htmlFor="hb-title" className="mb-1.5 block text-sm font-medium">Tittel</label>
          <input id="hb-title" className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} autoFocus />
        </div>
        <div>
          <label htmlFor="hb-cat" className="mb-1.5 block text-sm font-medium">Kategori</label>
          <select id="hb-cat" className={inputClass} value={category} onChange={(e) => setCategory(e.target.value)}>
            {Object.entries(HANDBOOK_CATEGORY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" onClick={onClose}>Avbryt</Button>
          <Button type="submit" variant="primary" disabled={pending || !title.trim()}>{pending && <Loader2 className="size-4 animate-spin" />} Opprett</Button>
        </div>
      </form>
    </Modal>
  );
}
