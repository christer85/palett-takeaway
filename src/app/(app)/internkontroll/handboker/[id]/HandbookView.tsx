"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Eye, Loader2, Pencil, Send, Trash2 } from "lucide-react";
import { HANDBOOK_CATEGORY, ikDate, ikDateTime } from "@/lib/ik";
import { PageHeader } from "@/components/shell/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { Switch } from "@/components/ui/Switch";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { SimpleText } from "@/components/ik/SimpleText";
import { acknowledge, archiveHandbook, saveAndPublish, saveDraft, updateHandbook } from "../actions";

type Version = { id: string; version_no: number; content: string | null; change_note: string | null; requires_ack: boolean; published_at: string | null };

export function HandbookView({ crumbs, isManager, book, current, draft, history, ackedByMe, ackList, startEditing, isKitchen = false }: {
  crumbs: string[];
  isManager: boolean;
  book: { id: string; title: string; category: string };
  current: Version | null;
  draft: Version | null;
  history: { id: string; version_no: number; published_at: string; by: string | null; change_note: string | null }[];
  ackedByMe: boolean;
  isKitchen?: boolean;
  ackList: { user_id: string; name: string; at: string | null }[];
  startEditing: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(isManager && (startEditing || (!current && !!draft)));
  const [pending, start] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [meta, setMeta] = useState(false);
  const run = (p: Promise<{ ok: boolean; message: string }>, after?: () => void) =>
    start(async () => { const r = await p; toast(r.message, r.ok ? "ok" : "error"); if (r.ok) { after?.(); router.refresh(); } });

  const read = ackList.filter((a) => a.at).length;

  return (
    <>
      <PageHeader crumbs={crumbs}
        status={current ? <Badge tone="ok" dot>Versjon {current.version_no}</Badge> : <Badge tone="off" dot>Ikke publisert</Badge>}
        actions={isManager && !editing && (
          <div className="flex gap-2">
            <Button onClick={() => setMeta(true)}>Navn og kategori</Button>
            <Button variant="primary" onClick={() => setEditing(true)}><Pencil className="size-4" /> {draft ? "Fortsett utkast" : "Ny versjon"}</Button>
          </div>
        )} />

      <div className="grid gap-6 p-4 sm:p-6 lg:grid-cols-[1fr_300px] lg:p-8">
        <div className="min-w-0 space-y-4">
          {editing ? (
            <Editor bookId={book.id} base={draft ?? current} isDraft={!!draft} nextNo={(draft?.version_no ?? (current?.version_no ?? 0) + 1)}
              onClose={() => setEditing(false)} pending={pending} run={run} />
          ) : current ? (
            <Card>
              <p className="mb-4 text-[13px] text-muted">{HANDBOOK_CATEGORY[book.category] ?? book.category} · versjon {current.version_no} · publisert {ikDate(current.published_at)}</p>
              <SimpleText text={current.content ?? ""} />
              {current.requires_ack && isKitchen && (
                <p className="mt-8 rounded-2xl bg-card-muted p-4 text-sm text-muted">Denne håndboken må bekreftes lest. Det gjør hver ansatt på sin egen innlogging (Min side), ikke på kjøkkenets felles bruker.</p>
              )}
              {current.requires_ack && !isKitchen && (
                <div className={cn("mt-8 flex flex-wrap items-center gap-3 rounded-2xl p-4", ackedByMe ? "bg-ok-bg" : "bg-card-muted")}>
                  {ackedByMe ? (
                    <p className="flex items-center gap-2 text-sm font-medium text-ok-fg"><CheckCircle2 className="size-5" /> Du har lest og forstått denne versjonen.</p>
                  ) : (
                    <>
                      <p className="flex-1 text-sm">Bekreft at du har lest og forstått innholdet.</p>
                      <Button variant="primary" className="h-11" disabled={pending} onClick={() => run(acknowledge(current.id))}>
                        {pending && <Loader2 className="size-4 animate-spin" />} Jeg har lest og forstått
                      </Button>
                    </>
                  )}
                </div>
              )}
            </Card>
          ) : (
            <Card><p className="text-sm text-muted">Håndboken er ikke publisert ennå.</p></Card>
          )}
        </div>

        <aside className="space-y-4">
          {isManager && current?.requires_ack && (
            <Card className="p-4">
              <CardTitle>Lest og forstått</CardTitle>
              <p className="mt-0.5 text-[13px] text-muted">{read} av {ackList.length} med tilgang har kvittert for versjon {current.version_no}.</p>
              <ul className="mt-3 space-y-1.5 text-sm">
                {[...ackList].sort((a, b) => Number(!!a.at) - Number(!!b.at) || a.name.localeCompare(b.name, "nb")).map((a) => (
                  <li key={a.user_id} className="flex items-center gap-2">
                    {a.at ? <CheckCircle2 className="size-4 text-ok-fg" /> : <span className="size-4 rounded-full border-2 border-warn-fg/60" />}
                    <span className="flex-1 truncate">{a.name}</span>
                    <span className="text-[12px] text-muted">{a.at ? ikDate(a.at) : "Mangler"}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <Card className="p-4">
            <CardTitle>Versjoner</CardTitle>
            {history.length === 0 ? <p className="mt-2 text-sm text-muted">Ingen publiserte versjoner.</p> : (
              <ol className="mt-3 space-y-2.5 text-sm">
                {history.map((h) => (
                  <li key={h.id}>
                    <p className="font-medium">Versjon {h.version_no} <span className="font-normal text-muted">· {ikDateTime(h.published_at)}</span></p>
                    <p className="text-[12px] text-muted">{h.by && `${h.by}${h.change_note ? " · " : ""}`}{h.change_note}</p>
                  </li>
                ))}
              </ol>
            )}
          </Card>
          {isManager && <Button variant="ghost" className="text-crit-fg" onClick={() => setConfirmDelete(true)}><Trash2 className="size-4" /> Slett håndboken</Button>}
        </aside>
      </div>

      {meta && <MetaModal book={book} onClose={() => setMeta(false)} pending={pending} run={run} />}
      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Slette håndboken?">
        <p className="text-sm text-muted">Håndboken og alle versjoner flyttes til arkivet. Kvitteringene beholdes.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={() => setConfirmDelete(false)}>Avbryt</Button>
          <Button variant="primary" className="bg-crit-fg hover:bg-crit-fg/90" disabled={pending}
            onClick={() => run(archiveHandbook(book.id), () => router.push("/internkontroll/handboker"))}>Slett</Button>
        </div>
      </Modal>
    </>
  );
}

function Editor({ bookId, base, isDraft, nextNo, onClose, pending, run }: {
  bookId: string; base: Version | null; isDraft: boolean; nextNo: number; onClose: () => void; pending: boolean;
  run: (p: Promise<{ ok: boolean; message: string; id?: string }>, after?: () => void) => void;
}) {
  const [content, setContent] = useState(base?.content ?? "");
  const [note, setNote] = useState(isDraft ? base?.change_note ?? "" : "");
  const [ack, setAck] = useState(base?.requires_ack ?? true);
  const [preview, setPreview] = useState(false);
  const [confirm, setConfirm] = useState(false);

  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <CardTitle>{isDraft ? `Utkast til versjon ${nextNo}` : `Ny versjon ${nextNo}`}</CardTitle>
        <Button variant="ghost" className="ml-auto h-8 px-2 text-[13px]" onClick={() => setPreview(!preview)}><Eye className="size-4" /> {preview ? "Rediger" : "Forhåndsvis"}</Button>
      </div>
      {preview ? (
        <div className="min-h-64 rounded-2xl border border-line p-4"><SimpleText text={content} /></div>
      ) : (
        <>
          <textarea aria-label="Innhold" rows={20} className={cn(inputClass, "h-auto min-h-80 py-3 font-mono text-[13px] leading-relaxed")} value={content} onChange={(e) => setContent(e.target.value)}
            placeholder={"# Overskrift\n\nVanlig tekst i avsnitt.\n\n## Underoverskrift\n- Punkt\n- Punkt med **fet** tekst\n1. Nummerert steg"} />
          <p className="mt-1 text-[12px] text-muted"># overskrift · ## underoverskrift · - punkt · 1. nummerert · **fet**</p>
        </>
      )}
      <div className="mt-4 space-y-3">
        <div>
          <label htmlFor="hb-note" className="mb-1.5 block text-sm font-medium">Hva er endret?</label>
          <input id="hb-note" className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} placeholder="F.eks. «Ny rutine for allergener»" />
        </div>
        <Switch checked={ack} onChange={setAck} label="Krever «lest og forstått»" description="Alle med tilgang må kvittere for den nye versjonen." />
      </div>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <Button onClick={onClose}>Lukk</Button>
        <Button disabled={pending} onClick={() => run(saveDraft(bookId, content, note, ack))}>{pending && <Loader2 className="size-4 animate-spin" />} Lagre utkast</Button>
        <Button variant="primary" disabled={pending || !content.trim()} onClick={() => setConfirm(true)}><Send className="size-4" /> Publiser</Button>
      </div>
      <Modal open={confirm} onClose={() => setConfirm(false)} title={`Publisere versjon ${nextNo}?`}>
        <p className="text-sm text-muted">Versjonen blir synlig for alle med tilgang.{ack && " Alle må kvittere på nytt."} Tidligere versjoner beholdes i historikken.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={() => setConfirm(false)}>Avbryt</Button>
          <Button variant="primary" disabled={pending} onClick={() => run(saveAndPublish(bookId, content, note, ack), () => { setConfirm(false); onClose(); })}>Publiser</Button>
        </div>
      </Modal>
    </Card>
  );
}

function MetaModal({ book, onClose, pending, run }: { book: { id: string; title: string; category: string }; onClose: () => void; pending: boolean; run: (p: Promise<{ ok: boolean; message: string }>, after?: () => void) => void }) {
  const [title, setTitle] = useState(book.title);
  const [category, setCategory] = useState(book.category);
  return (
    <Modal open onClose={onClose} title="Navn og kategori">
      <div className="space-y-3">
        <input aria-label="Tittel" className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
        <select aria-label="Kategori" className={inputClass} value={category} onChange={(e) => setCategory(e.target.value)}>
          {Object.entries(HANDBOOK_CATEGORY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Avbryt</Button>
          <Button variant="primary" disabled={pending} onClick={() => run(updateHandbook(book.id, title, category), onClose)}>Lagre</Button>
        </div>
      </div>
    </Modal>
  );
}
