import type { Database } from "@/lib/supabase/database.types";

export type Freq = Database["public"]["Enums"]["ik_frequency"];
export type UnitKind = Database["public"]["Enums"]["ik_unit_kind"];

export type Unit = { id: string; name: string; kind: UnitKind; min_c: number; max_c: number; placement: string | null; is_active: boolean; sort_order: number; qr_token: string };
export type TempLog = { id: string; unit_id: string; value_c: number; measured_at: string; comment: string | null; deviation_id: string | null; created_by: string | null; performed_by: string | null };
export type Receipt = {
  id: string; received_at: string; supplier: string; items: string | null; temperature_c: number | null;
  packaging_ok: boolean; dates_ok: boolean; labelling_ok: boolean; accepted: boolean; comment: string | null; deviation_id: string | null; created_by: string | null; performed_by: string | null;
};
export type Timing = "apning" | "stenging" | null;
export type Checklist = { id: string; name: string; area: string | null; frequency: Freq; items: string[]; is_active: boolean; sort_order: number; timing: Timing; weekday: number | null; created_at?: string };
export const TIMING: Record<"apning" | "stenging", string> = { apning: "Ved åpning", stenging: "Ved stenging" };
export type CleaningLog = { id: string; checklist_id: string; done_at: string; items_done: string[]; comment: string | null; created_by: string | null; performed_by: string | null; period_start: string | null; completed_at: string | null };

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

export const WEEKDAYS = ["mandag", "tirsdag", "onsdag", "torsdag", "fredag", "lørdag", "søndag"];

const addD = (d: string, n: number) => {
  const t = new Date(`${d}T12:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
};
const monday = (d: string) => addD(d, -((new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7));

/** Start på perioden som inneholder datoen (kalenderperioder). */
function periodOf(freq: Freq, d: string): string {
  const [y, m] = d.split("-").map(Number);
  switch (freq) {
    case "daglig": return d;
    case "ukentlig": return monday(d);
    case "manedlig": return `${d.slice(0, 7)}-01`;
    case "kvartalsvis": return `${y}-${String(Math.floor((m - 1) / 3) * 3 + 1).padStart(2, "0")}-01`;
    case "halvarlig": return `${y}-${m <= 6 ? "01" : "07"}-01`;
    case "arlig": return `${y}-01-01`;
  }
}
/** Start på perioden før. */
function previousPeriod(freq: Freq, start: string): string {
  return periodOf(freq, addD(start, -1));
}

export type LogLite = { checklist_id: string; period_start: string | null; completed_at: string | null; items_done: string[]; done_at: string; id?: string };

/**
 * Hvilken gjennomføring av listen gjelder nå?
 * - Daglig (og åpning/stenging): i dag. Ikke gjort i går = «ikke utført» i historikken, blir ikke stående.
 * - Ukentlig med fast ukedag: vises fra den dagen. Ikke gjort = forfalt til den er gjort (til neste ukes dag).
 * - Ukentlig uten ukedag (eldre lister): hele uka.
 * - Månedlig og sjeldnere: hele perioden. Ikke gjort forrige periode = forfalt til den er gjort.
 * Returnerer null når ingenting skal gjøres nå.
 */
export function occurrence(l: Checklist & { created_at?: string }, logs: LogLite[], today: string):
  | { period: string; overdue: boolean; dueLabel: string; progress: LogLite | null }
  | null {
  const mine = logs.filter((g) => g.checklist_id === l.id);
  const doneFor = (period: string, until: string) => mine.some((g) => g.completed_at && (g.period_start ?? g.done_at.slice(0, 10)) >= period && (g.period_start ?? g.done_at.slice(0, 10)) <= until);
  const progressFor = (period: string) => mine.find((g) => !g.completed_at && g.period_start === period) ?? null;
  const created = l.created_at ? l.created_at.slice(0, 10) : "0000-00-00";

  if (l.timing || l.frequency === "daglig") {
    return doneFor(today, today) ? null : { period: today, overdue: false, dueLabel: "I dag", progress: progressFor(today) };
  }
  if (l.frequency === "ukentlig" && l.weekday) {
    const thisDue = addD(monday(today), l.weekday - 1);
    const lastDue = addD(thisDue, -7);
    if (today >= thisDue) {
      if (doneFor(thisDue, today)) return null;
      return { period: thisDue, overdue: today > thisDue, dueLabel: today > thisDue ? `Forfalt (${WEEKDAYS[l.weekday - 1]})` : "I dag", progress: progressFor(thisDue) };
    }
    // Før årets ukedag: forrige ukes oppgave blir stående som forfalt til den er gjort
    if (lastDue >= created && !doneFor(lastDue, today)) {
      return { period: lastDue, overdue: true, dueLabel: `Forfalt (${WEEKDAYS[l.weekday - 1]} forrige uke)`, progress: progressFor(lastDue) };
    }
    return null;
  }
  const current = periodOf(l.frequency, today);
  if (l.frequency !== "ukentlig") {
    const prev = previousPeriod(l.frequency, current);
    // Forrige periode bare hvis listen fantes da
    if (addD(current, -1) >= created && !doneFor(prev, addD(current, -1)) && !doneFor(current, today)) {
      return { period: prev, overdue: true, dueLabel: "Forfalt (forrige periode)", progress: progressFor(prev) };
    }
  }
  if (doneFor(current, today)) return null;
  return { period: current, overdue: false, dueLabel: l.frequency === "ukentlig" ? "Denne uken" : "Denne perioden", progress: progressFor(current) };
}
