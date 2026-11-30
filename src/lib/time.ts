// Dato/klokkeslett i Oslo ↔ ISO-tidspunkt. Datoer «YYYY-MM-DD», klokkeslett «HH:MM» (24 t).
import { osloDateString, osloMidnight, osloParts } from "./format";

export function osloIso(date: string, time: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const [h, min] = time.split(":").map(Number);
  // Midnatt i Oslo + minutter; riktig også ved sommertid fordi vi regner fra lokal midnatt samme dag
  const base = osloMidnight(y, m, d).getTime() + (h * 60 + min) * 60000;
  // Juster hvis sommertidsskiftet skjer i løpet av natta (sjelden; vakter starter etter kl. 3)
  const p = osloParts(new Date(base));
  const drift = (p.hour * 60 + p.minute - (h * 60 + min)) * 60000;
  return new Date(base - (Math.abs(drift) < 3 * 3600000 ? drift : 0)).toISOString();
}

/** Start og slutt for en vakt; slutt før start betyr over midnatt. */
export function shiftRange(date: string, start: string, end: string) {
  const s = osloIso(date, start);
  let e = osloIso(date, end);
  if (e <= s) {
    const [y, m, d] = date.split("-").map(Number);
    e = osloIso(new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10), end);
  }
  return { starts_at: s, ends_at: e };
}

export const osloDate = (iso: string) => osloDateString(new Date(iso));
export function osloTime(iso: string): string {
  const p = osloParts(new Date(iso));
  return `${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}`;
}

/** ISO-ukedag (1 = mandag) for en dato */
export function isoWeekday(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() || 7;
}

export const minutes = (a: string, b: string) => Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60000);

/** 450 → «7,5 t», 480 → «8 t» */
export function formatHours(min: number): string {
  const h = min / 60;
  return `${new Intl.NumberFormat("nb-NO", { maximumFractionDigits: 1 }).format(h)} t`;
}

/** 90 → «1:30» */
export function formatHM(min: number): string {
  const sign = min < 0 ? "−" : "";
  const a = Math.abs(min);
  return `${sign}${Math.floor(a / 60)}:${String(a % 60).padStart(2, "0")}`;
}
