"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, FileSpreadsheet, Loader2, Upload } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { parseNum } from "@/lib/stock";
import { downloadTemplate, krToOre, mapColumns, methodFrom, normUnit, parseDelimited, readFile, yes, type ColumnSpec, type Table } from "@/lib/stock-import";
import { importItems, importSuppliers, type ImportItemRow, type ImportSupplierRow } from "@/app/(app)/lager/actions";

const ITEM_SPEC = [
  { key: "epd_nr", label: "EPD-nr", aliases: ["epd", "epdnummer"] },
  { key: "article_no", label: "Art.nr", aliases: ["artnr", "artikkelnr", "artikkelnummer", "vårt art.nr", "varenr", "varenummer"] },
  { key: "name", label: "Varenavn", aliases: ["navn", "vare", "beskrivelse", "varebeskrivelse"], required: true },
  { key: "category", label: "Kategori", aliases: ["varegruppe", "gruppe"] },
  { key: "producer", label: "Produsent", aliases: ["merke", "fabrikat"] },
  { key: "supplier", label: "Leverandør", aliases: ["leverandor", "lev"] },
  { key: "supplier_article_no", label: "Lev. art.nr", aliases: ["leverandørens art.nr", "levartnr", "leverandørartnr", "lev.varenr"] },
  { key: "base_unit", label: "Grunnenhet", aliases: ["enhet"] },
  { key: "order_unit_name", label: "Bestillingsenhet", aliases: ["forpakning", "kolli"] },
  { key: "order_unit_factor", label: "Antall per bestillingsenhet", aliases: ["omregning", "faktor", "innhold", "antall i forpakning", "antall"] },
  { key: "price", label: "Innpris", aliases: ["pris", "innpris per bestillingsenhet", "kostpris"] },
  { key: "lead_time_days", label: "Leveringstid (dager)", aliases: ["leveringstid", "ledetid"] },
  { key: "min_qty", label: "Minimum", aliases: ["min", "min. beholdning", "minimumsbeholdning"] },
  { key: "max_qty", label: "Ønsket beholdning", aliases: ["maks", "max", "maksimum"] },
  { key: "gtin", label: "GTIN", aliases: ["ean", "strekkode"] },
  { key: "note", label: "Notat", aliases: ["merknad", "kommentar"] },
] as const satisfies readonly ColumnSpec<string>[];

const SUPPLIER_SPEC = [
  { key: "name", label: "Navn", aliases: ["leverandør", "leverandor", "firma", "firmanavn"], required: true },
  { key: "contact_name", label: "Kontaktperson", aliases: ["kontakt"] },
  { key: "phone", label: "Telefon", aliases: ["tlf", "mobil"] },
  { key: "email", label: "E-post", aliases: ["epost", "email", "mail"] },
  { key: "customer_number", label: "Kundenummer", aliases: ["kundenr", "vårt kundenr"] },
  { key: "order_method", label: "Bestillingsmåte", aliases: ["bestilling"] },
  { key: "portal_url", label: "Nettportal", aliases: ["portal", "lenke", "url", "nettside"] },
  { key: "min_order", label: "Minste ordreverdi", aliases: ["min. ordre", "minimumsordre"] },
  { key: "is_producer", label: "Produsent", aliases: ["er produsent"] },
  { key: "note", label: "Notat", aliases: ["merknad", "kommentar"] },
] as const satisfies readonly ColumnSpec<string>[];

type Parsed<T> = { rows: T[]; errors: { row: number; text: string }[] };

function parseItems(table: Table): Parsed<ImportItemRow> & { missing: string[] } {
  const [header, ...body] = table;
  const map = mapColumns(header, [...ITEM_SPEC]);
  const missing = ITEM_SPEC.filter((s) => "required" in s && s.required && map[s.key] < 0).map((s) => s.label);
  const get = (r: string[], k: keyof typeof map) => (map[k] >= 0 ? (r[map[k]] ?? "").trim() || null : null);
  const rows: ImportItemRow[] = [];
  const errors: Parsed<ImportItemRow>["errors"] = [];
  body.forEach((r, i) => {
    const name = get(r, "name");
    if (!name) return;
    const base = normUnit(get(r, "base_unit")) ?? "stk";
    const factor = parseNum(get(r, "order_unit_factor")) ?? 1;
    const orderUnit = get(r, "order_unit_name") ?? (factor === 1 ? base : "kartong");
    const row: ImportItemRow = {
      epd_nr: get(r, "epd_nr")?.replace(/\D/g, "") || null,
      article_no: get(r, "article_no"),
      gtin: get(r, "gtin")?.replace(/\D/g, "") || null,
      name,
      category: get(r, "category"),
      producer: get(r, "producer"),
      supplier: get(r, "supplier"),
      supplier_article_no: get(r, "supplier_article_no"),
      base_unit: base,
      order_unit_name: orderUnit,
      order_unit_factor: factor,
      price_ore: krToOre(get(r, "price")),
      lead_time_days: parseNum(get(r, "lead_time_days")),
      min_qty: parseNum(get(r, "min_qty")),
      max_qty: parseNum(get(r, "max_qty")),
      note: get(r, "note"),
    };
    if (get(r, "base_unit") && !normUnit(get(r, "base_unit"))) errors.push({ row: i + 2, text: `Ukjent grunnenhet «${get(r, "base_unit")}» – bruker stk` });
    if (get(r, "price") && row.price_ore === null) errors.push({ row: i + 2, text: `Ugyldig innpris «${get(r, "price")}»` });
    if (!(factor > 0)) errors.push({ row: i + 2, text: "Antall per bestillingsenhet må være større enn 0" });
    rows.push(row);
  });
  return { rows, errors, missing };
}

function parseSuppliers(table: Table): Parsed<ImportSupplierRow> & { missing: string[] } {
  const [header, ...body] = table;
  const map = mapColumns(header, [...SUPPLIER_SPEC]);
  const missing = map.name < 0 ? ["Navn"] : [];
  const get = (r: string[], k: keyof typeof map) => (map[k] >= 0 ? (r[map[k]] ?? "").trim() || null : null);
  const rows: ImportSupplierRow[] = [];
  body.forEach((r) => {
    const name = get(r, "name");
    if (!name) return;
    rows.push({
      name,
      contact_name: get(r, "contact_name"),
      phone: get(r, "phone"),
      email: get(r, "email"),
      customer_number: get(r, "customer_number"),
      order_method: methodFrom(get(r, "order_method")),
      portal_url: get(r, "portal_url"),
      min_order_ore: krToOre(get(r, "min_order")),
      is_producer: yes(get(r, "is_producer")),
      note: get(r, "note"),
    });
  });
  return { rows, errors: [], missing };
}

export function ImportSheet({ kind, open, onClose }: { kind: "varer" | "leverandorer"; open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [table, setTable] = useState<Table | null>(null);
  const [fileName, setFileName] = useState("");
  const [paste, setPaste] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const spec = kind === "varer" ? ITEM_SPEC : SUPPLIER_SPEC;

  const parsed = useMemo(() => {
    if (!table || table.length < 2) return null;
    return kind === "varer" ? parseItems(table) : parseSuppliers(table);
  }, [table, kind]);

  const recognized = table ? spec.filter((s) => mapColumns(table[0], [...spec])[s.key] >= 0).map((s) => s.label) : [];

  async function onFile(f: File) {
    setError(null);
    try {
      const t = await readFile(f);
      setFileName(f.name);
      setTable(t);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Kunne ikke lese filen.");
    }
  }

  function reset() {
    setTable(null);
    setFileName("");
    setPaste("");
    setError(null);
  }

  function runImport() {
    if (!parsed || parsed.missing.length || !parsed.rows.length) return;
    start(async () => {
      const r = kind === "varer" ? await importItems(parsed.rows as ImportItemRow[]) : await importSuppliers(parsed.rows as ImportSupplierRow[]);
      if (!r.ok) return setError(r.message ?? "Importen feilet.");
      toast(r.message ?? "Importert.");
      reset();
      onClose();
      router.refresh();
    });
  }

  const preview = parsed?.rows.slice(0, 8) ?? [];
  const cols = kind === "varer" ? (["article_no", "epd_nr", "name", "supplier", "order_unit_name", "order_unit_factor", "price_ore"] as const) : (["name", "contact_name", "email", "order_method", "customer_number"] as const);
  const colLabel: Record<string, string> = {
    article_no: "Art.nr", epd_nr: "EPD", name: "Navn", supplier: "Leverandør", order_unit_name: "Best.enhet", order_unit_factor: "Antall", price_ore: "Innpris",
    contact_name: "Kontakt", email: "E-post", order_method: "Bestilling", customer_number: "Kundenr",
  };

  return (
    <Sheet
      open={open}
      onClose={() => {
        reset();
        onClose();
      }}
      title={kind === "varer" ? "Importer varer" : "Importer leverandører"}
      subtitle="Fra Excel (.xlsx), CSV eller innlimt fra et regneark"
      width="max-w-3xl"
      footer={
        <div className="flex items-center justify-between gap-2">
          <Button variant="ghost" onClick={reset} disabled={!table || pending}>Start på nytt</Button>
          <Button variant="primary" onClick={runImport} disabled={!parsed || !!parsed.missing.length || !parsed.rows.length || pending}>
            {pending && <Loader2 className="size-4 animate-spin" />}
            {parsed?.rows.length ? `Importer ${parsed.rows.length} rader` : "Importer"}
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        {!table ? (
          <>
            <div className="rounded-2xl border border-dashed border-line p-6 text-center">
              <FileSpreadsheet className="mx-auto size-8 text-muted" />
              <p className="mt-2 text-sm text-ink">Velg en Excel- eller CSV-fil med overskrifter i første rad.</p>
              <input ref={fileRef} type="file" accept=".xlsx,.csv,.txt" className="hidden" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Button variant="primary" onClick={() => fileRef.current?.click()}>
                  <Upload className="size-4" /> Velg fil
                </Button>
                <Button
                  onClick={() =>
                    kind === "varer"
                      ? downloadTemplate("varer-mal.csv", ITEM_SPEC.map((s) => s.label), ["1234567", "V-001", "Laksefilet", "Fisk", "Lerøy", "ASKO", "123456", "kg", "kolli", "5", "649,00", "2", "10", "25", "", ""])
                      : downloadTemplate("leverandorer-mal.csv", SUPPLIER_SPEC.map((s) => s.label), ["ASKO", "Kari Nordmann", "22 33 44 55", "ordre@asko.no", "12345", "Nettportal", "https://asko.no", "1500,00", "nei", ""])
                  }
                >
                  <Download className="size-4" /> Last ned mal
                </Button>
              </div>
            </div>
            <div>
              <label htmlFor="paste" className="mb-1.5 block text-sm font-medium text-ink">…eller lim inn fra Excel</label>
              <textarea
                id="paste"
                rows={5}
                className={cn(inputClass, "h-auto py-2 font-mono text-[12px]")}
                placeholder={spec.map((s) => s.label).join("\t")}
                value={paste}
                onChange={(e) => setPaste(e.target.value)}
              />
              <Button className="mt-2" disabled={!paste.trim()} onClick={() => { setFileName("Innlimt tabell"); setTable(parseDelimited(paste)); }}>
                Les inn
              </Button>
            </div>
            <div className="rounded-2xl bg-card-muted p-4 text-[13px] text-muted">
              <p className="mb-1 font-medium text-ink">Kolonner som gjenkjennes</p>
              <p>{spec.map((s) => s.label + ("required" in s && s.required ? " (påkrevd)" : "")).join(" · ")}</p>
              <p className="mt-2">
                {kind === "varer"
                  ? "Finnes varen fra før (samme EPD-nr eller art.nr), oppdateres den. Nye kategorier, leverandører og produsenter opprettes automatisk. Min/maks gjelder dette stedet. Bruk komma som desimaltegn, f.eks. 649,50."
                  : "Finnes leverandøren fra før (samme navn), oppdateres den. Bestillingsfrister og leveringsdager legges inn på hver leverandør etterpå."}
              </p>
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <FileSpreadsheet className="size-4 text-muted" />
              <span className="font-medium text-ink">{fileName}</span>
              <span className="text-muted">· {parsed?.rows.length ?? 0} rader</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {spec.map((s) => (
                <Badge key={s.key} tone={recognized.includes(s.label) ? "ok" : "off"}>{s.label}</Badge>
              ))}
            </div>
            {parsed?.missing.length ? (
              <p className="rounded-xl bg-crit-bg p-3 text-sm text-crit-fg">
                Fant ikke kolonnen {parsed.missing.join(", ")}. Sjekk at første rad har overskrifter.
              </p>
            ) : null}
            {parsed?.errors.length ? (
              <div className="rounded-xl bg-warn-bg p-3 text-[13px] text-warn-fg">
                <p className="font-medium">Sjekk disse radene:</p>
                <ul className="mt-1 list-disc pl-5">
                  {parsed.errors.slice(0, 8).map((e, i) => (
                    <li key={i}>Rad {e.row}: {e.text}</li>
                  ))}
                  {parsed.errors.length > 8 && <li>… og {parsed.errors.length - 8} til</li>}
                </ul>
              </div>
            ) : null}
            {preview.length > 0 && (
              <div className="overflow-x-auto rounded-2xl border border-line">
                <table className="w-full text-[13px]">
                  <thead>
                    <tr className="border-b border-line bg-card-muted text-left text-[12px] text-muted">
                      {cols.map((c) => <th key={c} className="px-3 py-2 font-medium">{colLabel[c]}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {preview.map((r, i) => (
                      <tr key={i} className="border-b border-line last:border-0">
                        {cols.map((c) => {
                          const v = (r as Record<string, unknown>)[c];
                          const text = c === "price_ore" ? (typeof v === "number" ? (v / 100).toLocaleString("nb-NO", { minimumFractionDigits: 2 }) : "") : c === "order_unit_factor" ? String(v).replace(".", ",") : (v as string | null) ?? "";
                          return <td key={c} className="px-3 py-1.5 whitespace-nowrap text-ink">{text}</td>;
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {parsed && parsed.rows.length > preview.length && <p className="px-3 py-2 text-[12px] text-muted">… og {parsed.rows.length - preview.length} rader til</p>}
              </div>
            )}
          </>
        )}
        {error && <p role="alert" className="rounded-xl bg-crit-bg p-3 text-sm text-crit-fg">{error}</p>}
      </div>
    </Sheet>
  );
}
