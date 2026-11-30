"use client";

import { useState, useTransition } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/Switch";
import { toast } from "@/components/ui/Toast";
import { inputClass } from "@/components/forms/Field";
import { deleteCategory, saveCategory } from "../actions";

export function CategoryDialog({
  value,
  onClose,
  onSaved,
}: {
  value: { id?: string; name: string; is_visible: boolean };
  onClose: () => void;
  onSaved: (id?: string) => void;
}) {
  const [name, setName] = useState(value.name);
  const [visible, setVisible] = useState(value.is_visible);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <Modal open onClose={onClose} title={value.id ? "Endre kategori" : "Ny kategori"}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const res = await saveCategory({ id: value.id, name, is_visible: visible });
            if (!res.ok) return setError(res.message ?? "Kunne ikke lagre.");
            toast(res.message ?? "Lagret.");
            onSaved(res.id);
          });
        }}
        className="space-y-4"
      >
        <div>
          <label htmlFor="cat-name" className="mb-1.5 block text-sm font-medium text-ink">Navn</label>
          <input id="cat-name" className={inputClass} value={name} onChange={(e) => setName(e.target.value)} autoFocus placeholder="F.eks. Frokost" maxLength={60} />
        </div>
        <Switch checked={visible} onChange={setVisible} label="Vis i menyen" description="Skjulte kategorier vises ikke for gjester." />
        {error && <p role="alert" className="text-sm text-crit-fg">{error}</p>}
        <div className="flex items-center gap-2 pt-2">
          {value.id && (
            <Button
              type="button"
              variant="ghost"
              className="text-crit-fg"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const res = await deleteCategory(value.id!);
                  if (!res.ok) return setError(res.message ?? "Kunne ikke slette.");
                  toast("Kategorien er slettet.");
                  onSaved();
                })
              }
            >
              <Trash2 className="size-4" />
              Slett
            </Button>
          )}
          <div className="ml-auto flex gap-2">
            <Button type="button" onClick={onClose}>Avbryt</Button>
            <Button type="submit" variant="primary" disabled={pending || !name.trim()}>
              {pending && <Loader2 className="size-4 animate-spin" />}
              {value.id ? "Lagre" : "Opprett"}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
