"use client";

import { useEffect, useMemo, useRef } from "react";
import { Camera, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { shrinkImage } from "@/lib/image";
import { registerAttachments } from "../actions";

const MAX_FILES = 6;
const ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf";

/** Velg eller ta bilder. Viser miniatyrer; selve opplastingen gjøres med uploadDeviationFiles. */
export function PhotoPicker({ files, onChange }: { files: File[]; onChange: (f: File[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const previews = useMemo(() => files.map((f) => (f.type.startsWith("image/") ? URL.createObjectURL(f) : "")), [files]);
  useEffect(() => () => previews.forEach((u) => u && URL.revokeObjectURL(u)), [previews]);

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {files.map((f, i) => (
          <div key={i} className="relative size-20 overflow-hidden rounded-xl border border-line bg-card-muted">
            {previews[i] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={previews[i]} alt="" className="size-full object-cover" />
            ) : (
              <span className="flex size-full items-center justify-center p-1 text-center text-[11px] text-muted">{f.name}</span>
            )}
            <button type="button" aria-label="Fjern bilde" onClick={() => onChange(files.filter((_, j) => j !== i))}
              className="absolute top-1 right-1 rounded-full bg-black/60 p-0.5 text-white">
              <X className="size-3.5" />
            </button>
          </div>
        ))}
        {files.length < MAX_FILES && (
          <button type="button" onClick={() => input.current?.click()}
            className="flex size-20 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-line text-[12px] text-muted hover:bg-card-muted hover:text-ink">
            <Camera className="size-5" />
            Bilde
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        multiple
        className="hidden"
        onChange={(e) => {
          const picked = Array.from(e.target.files ?? []).filter((f) => f.size <= 25 * 1024 * 1024);
          onChange([...files, ...picked].slice(0, MAX_FILES));
          e.target.value = "";
        }}
      />
    </div>
  );
}

/** Krymper og laster opp filer til den private bøtta, og kobler dem til avviket. */
export async function uploadDeviationFiles(locationId: string, deviationId: string, files: File[]) {
  if (!files.length) return { ok: true, message: "" };
  const supabase = createClient();
  const uploaded: { path: string; file_name: string; mime_type: string; size_bytes: number }[] = [];
  for (const f of files) {
    const { blob, type, name } = await shrinkImage(f);
    if (blob.size > 10 * 1024 * 1024) continue;
    const ext = type === "application/pdf" ? "pdf" : type.split("/")[1] ?? "jpg";
    const path = `${locationId}/avvik/${deviationId}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("ik-files").upload(path, blob, { contentType: type, upsert: false });
    if (!error) uploaded.push({ path, file_name: name, mime_type: type, size_bytes: blob.size });
  }
  if (uploaded.length < files.length && !uploaded.length) return { ok: false, message: "Bildene kunne ikke lastes opp." };
  const r = await registerAttachments(deviationId, uploaded);
  if (r.ok && uploaded.length < files.length) return { ok: false, message: `${files.length - uploaded.length} av bildene kunne ikke lastes opp.` };
  return r;
}
