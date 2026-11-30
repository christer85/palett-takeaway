"use client";

import { useRef, useState, useTransition } from "react";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { FormMessage } from "@/components/forms/Field";
import { setLogo, type FormState } from "./actions";

const MAX_BYTES = 2 * 1024 * 1024;
const TYPES = ["image/png", "image/jpeg", "image/webp"];

export function LogoCard({ locationId, logoUrl, canEdit, lang }: { locationId: string; logoUrl: string | null; canEdit: boolean; lang: "nb" | "en" }) {
  const nb = lang === "nb";
  const input = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const [state, setState] = useState<FormState>({ ok: null });

  function upload(file: File) {
    if (!TYPES.includes(file.type)) return setState({ ok: false, message: nb ? "Bruk PNG, JPG eller WebP." : "Use PNG, JPG or WebP." });
    if (file.size > MAX_BYTES) return setState({ ok: false, message: nb ? "Bildet kan være maks 2 MB." : "Max 2 MB." });
    start(async () => {
      const ext = file.type.split("/")[1].replace("jpeg", "jpg");
      const path = `${locationId}/logo-${Date.now()}.${ext}`;
      const { error } = await createClient().storage.from("logos").upload(path, file, { contentType: file.type, upsert: false });
      if (error) return setState({ ok: false, message: nb ? "Opplastingen feilet. Prøv igjen." : "Upload failed. Try again." });
      setState(await setLogo(path));
    });
  }

  return (
    <Card id="logo" className="scroll-mt-6">
      <CardTitle>Logo</CardTitle>
      <p className="mt-1 text-sm text-muted">{nb ? "Vises i nettbestillingen og på kvitteringer." : "Shown in online ordering and on receipts."}</p>
      <div className="mt-5 flex flex-wrap items-center gap-5">
        <div className="flex size-24 items-center justify-center overflow-hidden rounded-2xl border border-dashed border-line bg-card-muted">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt={nb ? "Logo" : "Logo"} className="size-full object-contain p-2" />
          ) : (
            <ImagePlus className="size-7 text-muted" strokeWidth={1.5} />
          )}
        </div>
        <div className="space-y-2">
          <div className="flex gap-2">
            <input
              ref={input}
              type="file"
              accept={TYPES.join(",")}
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) upload(f);
                e.target.value = "";
              }}
            />
            <Button type="button" onClick={() => input.current?.click()} disabled={!canEdit || pending}>
              {pending ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />}
              {logoUrl ? (nb ? "Bytt logo" : "Replace") : nb ? "Last opp logo" : "Upload logo"}
            </Button>
            {logoUrl && (
              <Button type="button" variant="ghost" disabled={!canEdit || pending} onClick={() => start(async () => setState(await setLogo(null)))}>
                <Trash2 className="size-4" />
                {nb ? "Fjern" : "Remove"}
              </Button>
            )}
          </div>
          <p className="text-[13px] text-muted">{nb ? "PNG, JPG eller WebP, maks 2 MB. Kvadratisk ser best ut." : "PNG, JPG or WebP, max 2 MB. Square works best."}</p>
          <FormMessage ok={state.ok} message={state.message} />
        </div>
      </div>
    </Card>
  );
}
