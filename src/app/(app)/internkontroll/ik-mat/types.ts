import type { Database } from "@/lib/supabase/database.types";

export type Freq = Database["public"]["Enums"]["ik_frequency"];
export type UnitKind = Database["public"]["Enums"]["ik_unit_kind"];

export type Unit = { id: string; name: string; kind: UnitKind; min_c: number; max_c: number; placement: string | null; is_active: boolean; sort_order: number; qr_token: string };
export type TempLog = { id: string; unit_id: string; value_c: number; measured_at: string; comment: string | null; deviation_id: string | null; created_by: string | null };
export type Receipt = {
  id: string; received_at: string; supplier: string; items: string | null; temperature_c: number | null;
  packaging_ok: boolean; dates_ok: boolean; labelling_ok: boolean; accepted: boolean; comment: string | null; deviation_id: string | null; created_by: string | null;
};
export type Timing = "apning" | "stenging" | null;
export type Checklist = { id: string; name: string; area: string | null; frequency: Freq; items: string[]; is_active: boolean; sort_order: number; timing: Timing };
export const TIMING: Record<"apning" | "stenging", string> = { apning: "Ved åpning", stenging: "Ved stenging" };
export type CleaningLog = { id: string; checklist_id: string; done_at: string; items_done: string[]; comment: string | null; created_by: string | null };

export const KIND: Record<UnitKind, string> = { kjol: "Kjøl", frys: "Frys", varmholding: "Varmholding" };
export const FREQ: Record<Freq, string> = {
  daglig: "Daglig", ukentlig: "Ukentlig", manedlig: "Månedlig", kvartalsvis: "Hvert kvartal", halvarlig: "Hvert halvår", arlig: "Årlig",
};

/** 3.5 → «3,5» */
export const c = (v: number | null | undefined) => (v === null || v === undefined ? "–" : String(Number(v)).replace(".", ","));
/** «3,5» / «-18» → 3.5 / -18 */
export const parseTemp = (s: string) => {
  const n = Number(s.trim().replace(",", ".").replace("−", "-"));
  return s.trim() === "" || Number.isNaN(n) ? null : n;
};
