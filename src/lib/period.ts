// Perioder for statistikk og oppgjør, regnet i Oslo-tid. Datoer som «YYYY-MM-DD».
import { addDays, osloDateString, osloMidnight } from "./format";

export const PERIODS = [
  { key: "i-dag", label: "I dag" },
  { key: "i-gar", label: "I går" },
  { key: "denne-uken", label: "Denne uken" },
  { key: "forrige-uke", label: "Forrige uke" },
  { key: "denne-maneden", label: "Denne måneden" },
  { key: "forrige-maned", label: "Forrige måned" },
  { key: "siste-30", label: "Siste 30 dager" },
] as const;
export type PeriodKey = (typeof PERIODS)[number]["key"];

/** Mandag i uka til en dato */
export function mondayOf(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay() || 7;
  return addDays(date, 1 - wd);
}

/** Fra-dato (inkl.) og til-dato (eksl.) for en periode, pluss like lang periode før (til sammenligning). */
export function periodRange(key: PeriodKey, today = osloDateString()) {
  const [y, m] = today.split("-").map(Number);
  const firstOfMonth = `${y}-${String(m).padStart(2, "0")}-01`;
  const prevMonth = m === 1 ? `${y - 1}-12-01` : `${y}-${String(m - 1).padStart(2, "0")}-01`;
  let from: string, to: string;
  switch (key) {
    case "i-dag": from = today; to = addDays(today, 1); break;
    case "i-gar": from = addDays(today, -1); to = today; break;
    case "denne-uken": from = mondayOf(today); to = addDays(today, 1); break;
    case "forrige-uke": from = addDays(mondayOf(today), -7); to = mondayOf(today); break;
    case "denne-maneden": from = firstOfMonth; to = addDays(today, 1); break;
    case "forrige-maned": from = prevMonth; to = firstOfMonth; break;
    case "siste-30": from = addDays(today, -29); to = addDays(today, 1); break;
  }
  const days = Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
  // «Denne uken/måneden» sammenlignes med like mange dager i forrige uke/måned
  const prevFrom = key === "denne-maneden" ? prevMonth : key === "forrige-maned" ? (() => { const [py, pm] = prevMonth.split("-").map(Number); return pm === 1 ? `${py - 1}-12-01` : `${py}-${String(pm - 1).padStart(2, "0")}-01`; })() : addDays(from, -(key === "denne-uken" ? 7 : days));
  const prevTo = key === "forrige-maned" ? prevMonth : addDays(prevFrom, days);
  return { from, to, days, prevFrom, prevTo };
}

export function toUtc(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return osloMidnight(y, m, d).toISOString();
}

/** ISO-uke for en mandag: «2026-W48» */
export function weekKey(monday: string): string {
  const [y, m, d] = monday.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + 3)); // torsdag i samme uke
  const year = t.getUTCFullYear();
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const week = 1 + Math.round(((t.getTime() - jan4.getTime()) / 86400000 - 3 + ((jan4.getUTCDay() + 6) % 7)) / 7);
  return `${year}-W${String(week).padStart(2, "0")}`;
}

/** «2026-W48» → mandag «2026-11-23» */
export function mondayOfWeekKey(key: string): string | null {
  const m = /^(\d{4})-W(\d{2})$/.exec(key);
  if (!m) return null;
  const year = Number(m[1]);
  const week = Number(m[2]);
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const mon1 = addDays(jan4.toISOString().slice(0, 10), -(((jan4.getUTCDay() + 6) % 7)));
  return addDays(mon1, (week - 1) * 7);
}

const MONTHS = ["jan.", "feb.", "mars", "april", "mai", "juni", "juli", "aug.", "sep.", "okt.", "nov.", "des."];

/** «Uke 46 · 9.–15. nov.» */
export function weekLabel(monday: string): string {
  const sunday = addDays(monday, 6);
  const [, m1, d1] = monday.split("-").map(Number);
  const [, m2, d2] = sunday.split("-").map(Number);
  const week = Number(weekKey(monday).slice(-2));
  const range = m1 === m2 ? `${d1}.–${d2}. ${MONTHS[m2 - 1]}` : `${d1}. ${MONTHS[m1 - 1]}–${d2}. ${MONTHS[m2 - 1]}`;
  return `Uke ${week} · ${range}`;
}

/** «ons. 25.11.» */
export function shortDay(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const wd = ["søn.", "man.", "tir.", "ons.", "tor.", "fre.", "lør."][new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${wd} ${d}.${m}.`;
}
