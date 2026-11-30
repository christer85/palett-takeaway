"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Plus } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { toast } from "@/components/ui/Toast";
import { inputClass } from "@/components/forms/Field";
import { saveCategory } from "../actions";

export function CategoriesModal({ open, onClose, categories }: { open: boolean; onClose: () => void; categories: { id: string; name: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [names, setNames] = useState<Record<string, string>>({});
  const [added, setAdded] = useState("");

  const run = (id: string | null, name: string, after?: () => void) =>
    start(async () => {
      const r = await saveCategory(id, name);
      toast(r.message ?? "", r.ok ? "ok" : "error");
      if (r.ok) {
        after?.();
        router.refresh();
      }
    });

  return (
    <Modal open={open} onClose={onClose} title="Kategorier">
      <ul className="max-h-[50vh] space-y-2 overflow-y-auto">
        {categories.map((c) => {
          const value = names[c.id] ?? c.name;
          return (
            <li key={c.id} className="flex gap-2">
              <input className={inputClass} value={value} onChange={(e) => setNames({ ...names, [c.id]: e.target.value })} aria-label="Kategorinavn" />
              <Button aria-label="Lagre" disabled={pending || value === c.name || !value.trim()} onClick={() => run(c.id, value)}>
                <Check className="size-4" />
              </Button>
            </li>
          );
        })}
        {categories.length === 0 && <li className="text-sm text-muted">Ingen kategorier ennå.</li>}
      </ul>
      <form
        className="mt-4 flex gap-2 border-t border-line pt-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (added.trim()) run(null, added, () => setAdded(""));
        }}
      >
        <input className={inputClass} placeholder="Ny kategori, f.eks. Fisk" value={added} onChange={(e) => setAdded(e.target.value)} />
        <Button type="submit" variant="primary" disabled={pending || !added.trim()}>
          <Plus className="size-4" /> Legg til
        </Button>
      </form>
    </Modal>
  );
}
