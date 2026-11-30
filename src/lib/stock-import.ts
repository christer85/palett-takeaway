// Lesing av CSV/Excel/innlimt tabell for import av varer og leverandører (kjører i nettleseren).
import { parseNum } from "@/lib/stock";

export type Table = string[][];

/** CSV med ; , eller tab som skilletegn (gjettes), og "anførselstegn". */
export function parseDelimited(text: string): Table {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  const counts = [";", "\t", ","].map((d) => [d, firstLine.split(d).length - 1] as const);
  const delim = counts.sort((a, b) => b[1] - a[1])[0][1] > 0 ? counts[0][0] : ";";
  const rows: Table = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && cell === "") quoted = true;
    else if (c === delim) {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some((c) => c));
}

export async function readFile(file: File): Promise<Table> {
  if (/\.xlsx$/i.test(file.name)) {
    const { readSheet } = await import("read-excel-file/browser");
    const data = (await readSheet(file)) as unknown[][];
    return data
      .map((r) => r.map((c) => (c === null || c === undefined ? "" : c instanceof Date ? c.toISOString().slice(0, 10) : String(c).trim())))
      .filter((r) => r.some((c) => c));
  }
  if (/\.xls$/i.test(file.name)) throw new Error("Gamle .xls-filer støttes ikke. Lagre som .xlsx eller CSV i Excel først.");
  const buf = await file.arrayBuffer();
  // Excel lagrer ofte CSV som Windows-1252; prøv UTF-8 først
  let text = new TextDecoder("utf-8").decode(buf);
  if (text.includes("�")) text = new TextDecoder("windows-1252").decode(buf);
  return parseDelimited(text.replace(/^﻿/, ""));
}

export const norm = (h: string) =>
  h
    .toLowerCase()
    .replace(/\(.*?\)/g, "")
    .replace(/[\s._\-:/]/g, "")
    .replace(/ø/g, "o")
    .replace(/å/g, "a")
    .replace(/æ/g, "ae");

export type ColumnSpec<K extends string> = { key: K; label: string; aliases: string[]; required?: boolean };

/** Finn hvilken kolonne i filen som hører til hvilket felt, ut fra overskriftene. */
export function mapColumns<K extends string>(header: string[], spec: ColumnSpec<K>[]) {
  const map = {} as Record<K, number>;
  const used = new Set<number>();
  for (const s of spec) {
    const names = [s.label, ...s.aliases].map(norm);
    const idx = header.findIndex((h, i) => !used.has(i) && names.includes(norm(h)));
    if (idx >= 0) {
      map[s.key] = idx;
      used.add(idx);
    } else map[s.key] = -1;
  }
  return map;
}

export function normUnit(u: string | null | undefined): string | null {
  const x = norm(u ?? "");
  if (!x) return null;
  if (["stk", "st", "stykk", "stykker", "pcs", "ea"].includes(x)) return "stk";
  if (["kg", "kilo", "kilogram"].includes(x)) return "kg";
  if (["l", "liter", "ltr", "lit"].includes(x)) return "liter";
  if (["g", "gr", "gram"].includes(x)) return "g";
  if (["pk", "pakke", "pakning", "pak", "pkt"].includes(x)) return "pakke";
  return null;
}

/** Kroner (tekst/tall) → øre */
export function krToOre(v: string | null | undefined): number | null {
  const n = parseNum(v ?? "");
  return n === null ? null : Math.round(n * 100);
}

export const yes = (v: string | null | undefined) => ["ja", "j", "x", "1", "true", "yes"].includes(norm(v ?? ""));

export function methodFrom(v: string | null | undefined): string | null {
  const x = norm(v ?? "");
  if (!x) return null;
  if (x.includes("post") || x.includes("mail")) return "epost";
  if (x.includes("portal") || x.includes("nett") || x.includes("web")) return "portal";
  if (x.includes("tlf") || x.includes("telefon") || x.includes("ring")) return "telefon";
  return "edi";
}

/** CSV-mal med semikolon (åpnes riktig i norsk Excel) */
export function downloadTemplate(filename: string, header: string[], example: string[]) {
  const csv = "﻿" + [header, example].map((r) => r.map((c) => (/[;"\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
