"use client";

import { useState, useTransition } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { toast } from "@/components/ui/Toast";
import { inputClass } from "@/components/forms/Field";
import { addHeading, deleteProduct, renameHeading } from "../actions";

/** Mellomoverskrift deler opp en kategori, f.eks. «Wraps» og «Sandwiches». */
export function HeadingDialog({
  value,
  categoryId,
  onClose,
  onSaved,
}: {
  value: { id?: string; name: string };
  categoryId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(value.name);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; message?: string }>, msg: string) =>
    start(async () => {
      const res = await fn();
      if (!res.ok) return setError(res.message ?? "Kunne ikke lagre.");
      toast(msg);
      onSaved();
    });

  return (
    <Modal open onClose={onClose} title={value.id ? "Endre mellomoverskrift" : "Ny mellomoverskrift"}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(() => (value.id ? renameHeading(value.id, name) : addHeading(categoryId, name)), "Mellomoverskriften er lagret.");
        }}
        className="space-y-4"
      >
        <p className="text-sm text-muted">Legges nederst i kategorien. Dra den dit du vil ha den.</p>
        <input aria-label="Overskrift" className={inputClass} value={name} onChange={(e) => setName(e.target.value)} autoFocus placeholder="F.eks. Sandwiches" maxLength={60} />
        {error && <p role="alert" className="text-sm text-crit-fg">{error}</p>}
        <div className="flex gap-2">
          {value.id && (
            <Button type="button" variant="ghost" className="text-crit-fg" disabled={pending} onClick={() => run(() => deleteProduct(value.id!), "Mellomoverskriften er slettet.")}>
              <Trash2 className="size-4" />
              Slett
            </Button>
          )}
          <div className="ml-auto flex gap-2">
            <Button type="button" onClick={onClose}>Avbryt</Button>
            <Button type="submit" variant="primary" disabled={pending || !name.trim()}>
              {pending && <Loader2 className="size-4 animate-spin" />}
              Lagre
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
