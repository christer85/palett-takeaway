"use client";

import { useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileText, Image as ImageIcon, Loader2, Paperclip, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { shrinkImage } from "@/lib/image";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { toast } from "@/components/ui/Toast";
import { registerRiskFiles, removeRiskFile } from "../actions";

const ACCEPT = "application/pdf,image/jpeg,image/png,image/webp,image/heic,image/heif";
const MAX = 10 * 1024 * 1024;

export type RiskFile = { id: string; file_name: string; mime_type: string; url: string | null };

/** Vedlegg på en risikoanalyse, f.eks. eksisterende HACCP-plan som PDF. Ledere laster opp og fjerner. */
export function RiskFiles({ locationId, assessmentId, files, isManager }: { locationId: string; assessmentId: string; files: RiskFile[]; isManager: boolean }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  if (!files.length && !isManager) return null;

  const upload = (picked: File[]) =>
    start(async () => {
      const supabase = createClient();
      const done: { path: string; file_name: string; mime_type: string; size_bytes: number }[] = [];
      let tooBig = 0;
      for (const f of picked) {
        const { blob, type, name } = await shrinkImage(f);
        if (blob.size > MAX) { tooBig++; continue; }
        const ext = type === "application/pdf" ? "pdf" : type.split("/")[1] ?? "jpg";
        const path = `${locationId}/risiko/${assessmentId}/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage.from("ik-files").upload(path, blob, { contentType: type, upsert: false });
        if (!error) done.push({ path, file_name: name, mime_type: type, size_bytes: blob.size });
      }
      if (!done.length) return toast(tooBig ? "Filen er større enn 10 MB." : "Filen kunne ikke lastes opp.", "error");
      const r = await registerRiskFiles(assessmentId, done);
      toast(tooBig ? `${r.message} ${tooBig} fil(er) var større enn 10 MB.` : r.message, r.ok ? "ok" : "error");
      router.refresh();
    });

  return (
    <Card>
      <div className="flex items-center justify-between gap-2">
        <CardTitle>Vedlegg</CardTitle>
        {isManager && (
          <Button onClick={() => input.current?.click()} disabled={pending}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Paperclip className="size-4" />} Last opp PDF
          </Button>
        )}
      </div>
      {files.length === 0 ? (
        <p className="mt-2 text-sm text-muted">Legg ved eksisterende HACCP-plan eller risikovurdering som PDF (maks 10 MB).</p>
      ) : (
        <ul className="mt-3 divide-y divide-line rounded-xl border border-line">
          {files.map((f) => (
            <li key={f.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
              {f.mime_type === "application/pdf" ? <FileText className="size-4 shrink-0 text-muted" /> : <ImageIcon className="size-4 shrink-0 text-muted" />}
              {f.url ? (
                <a href={f.url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate text-accent hover:underline">{f.file_name}</a>
              ) : (
                <span className="min-w-0 flex-1 truncate">{f.file_name}</span>
              )}
              {isManager && (
                <button type="button" className="rounded-lg p-1.5 text-muted hover:text-crit-fg" aria-label={`Fjern ${f.file_name}`} disabled={pending}
                  onClick={() => start(async () => { const r = await removeRiskFile(f.id); toast(r.message, r.ok ? "ok" : "error"); router.refresh(); })}>
                  <Trash2 className="size-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <input ref={input} type="file" accept={ACCEPT} multiple className="hidden"
        onChange={(e) => { const picked = Array.from(e.target.files ?? []); e.target.value = ""; if (picked.length) upload(picked.slice(0, 5)); }} />
    </Card>
  );
}
