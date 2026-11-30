"use client";

import { useMemo, useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import type { MenuCategory } from "@/lib/data/menu";
import { formatKr, parseKr } from "@/lib/format";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { importProducts } from "../actions";

/** Lim inn fra et regneark: navn; pris; beskrivelse (semikolon, tab eller komma). */
function parse(text: string) {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const cols = line.includes("\t") ? line.split("\t") : line.includes(";") ? line.split(";") : line.split(",");
      const [name = "", price = "", ...rest] = cols.map((c) => c.trim().replace(/^"|"$/g, ""));
      return { name, price_ore: parseKr(price), description: rest.join(", ") || null };
    })
    .filter((r) => !/^navn$/i.test(r.name)); // hopp over overskriftsrad
}

export function ImportDialog({
  categories,
  defaultCategoryId,
  onClose,
  onDone,
}: {
  categories: MenuCategory[];
  defaultCategoryId: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const [text, setText] = useState("");
  const [categoryId, setCategoryId] = useState(defaultCategoryId);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const rows = useMemo(() => parse(text), [text]);
  const valid = rows.filter((r) => r.name && r.price_ore !== null);

  return (
    <Modal open onClose={onClose} title="Importer produkter">
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <Badge tone="off">Wolt: Ikke tilkoblet</Badge>
          <Badge tone="off">Foodora: Ikke tilkoblet</Badge>
        </div>
        <p className="text-sm text-muted">
          Lim inn fra et regneark, én rett per linje: <span className="font-medium text-ink">navn; pris; beskrivelse</span>
        </p>
        <textarea
          aria-label="Produkter som skal importeres"
          rows={6}
          className={cn(inputClass, "h-auto resize-none py-2.5 font-mono text-[13px]")}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={"Mango lassi; 69; Mango, yoghurt og kardemomme\nBanankake; 49"}
        />
        <div>
          <label htmlFor="imp-cat" className="mb-1.5 block text-sm font-medium text-ink">Legg i kategori</label>
          <select id="imp-cat" className={inputClass} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
        {rows.length > 0 && (
          <ul className="max-h-40 divide-y divide-line overflow-y-auto rounded-xl border border-line text-sm">
            {rows.map((r, i) => (
              <li key={i} className="flex items-center justify-between gap-3 px-3 py-2">
                <span className={cn("truncate", !r.name && "text-crit-fg")}>{r.name || "Mangler navn"}</span>
                <span className={cn("tabular", r.price_ore === null ? "text-crit-fg" : "text-muted")}>
                  {r.price_ore === null ? "Ugyldig pris" : formatKr(r.price_ore)}
                </span>
              </li>
            ))}
          </ul>
        )}
        {error && <p role="alert" className="text-sm text-crit-fg">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Avbryt</Button>
          <Button
            variant="primary"
            disabled={pending || valid.length === 0}
            onClick={() =>
              start(async () => {
                const res = await importProducts(categoryId, valid.map((r) => ({ name: r.name, description: r.description, price_ore: r.price_ore! })));
                if (!res.ok) return setError(res.message ?? "Importen feilet.");
                toast(res.message ?? "Importert.");
                onDone();
              })
            }
          >
            {pending && <Loader2 className="size-4 animate-spin" />}
            Importer {valid.length > 0 ? valid.length : ""}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
