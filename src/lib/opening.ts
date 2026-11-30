import { osloParts } from "./format";

export type OpeningHour = {
  weekday: number; // ISO: 1 = mandag … 7 = søndag
  is_closed: boolean;
  opens_at: string | null; // «10:00» eller «10:00:00»
  closes_at: string | null;
};

export type OpenStatus =
  | { open: true; closesAt: string; closingSoon: boolean }
  | { open: false; opensAt: string; opensDay: "today" | "tomorrow" | number }
  | { open: false; opensAt: null; opensDay: null }; // ingen åpningstider

const ISO_DAY: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

const toMinutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};
const hhmm = (t: string) => t.slice(0, 5);

/**
 * Åpent eller stengt nå, beregnet i Europe/Oslo.
 * Stengetid før eller lik åpningstid betyr at stedet stenger etter midnatt.
 */
export function getOpenStatus(hours: OpeningHour[], now: Date = new Date()): OpenStatus {
  const p = osloParts(now);
  const today = ISO_DAY[p.weekday];
  const nowMin = p.hour * 60 + p.minute;
  const byDay = new Map(hours.map((h) => [h.weekday, h]));
  const isOpenDay = (h?: OpeningHour): h is OpeningHour & { opens_at: string; closes_at: string } =>
    !!h && !h.is_closed && !!h.opens_at && !!h.closes_at;

  // Åpent fra i går og over midnatt?
  const yesterday = byDay.get(today === 1 ? 7 : today - 1);
  if (isOpenDay(yesterday) && toMinutes(yesterday.closes_at) <= toMinutes(yesterday.opens_at)) {
    if (nowMin < toMinutes(yesterday.closes_at)) {
      return { open: true, closesAt: hhmm(yesterday.closes_at), closingSoon: toMinutes(yesterday.closes_at) - nowMin <= 30 };
    }
  }

  const t = byDay.get(today);
  if (isOpenDay(t)) {
    const o = toMinutes(t.opens_at);
    const c = toMinutes(t.closes_at);
    const overnight = c <= o;
    if (nowMin >= o && (overnight || nowMin < c)) {
      const left = overnight ? c + 1440 - nowMin : c - nowMin;
      return { open: true, closesAt: hhmm(t.closes_at), closingSoon: left <= 30 };
    }
    if (nowMin < o) return { open: false, opensAt: hhmm(t.opens_at), opensDay: "today" };
  }

  for (let i = 1; i <= 7; i++) {
    const wd = ((today - 1 + i) % 7) + 1;
    const h = byDay.get(wd);
    if (isOpenDay(h)) return { open: false, opensAt: hhmm(h.opens_at), opensDay: i === 1 ? "tomorrow" : wd };
  }
  return { open: false, opensAt: null, opensDay: null };
}

export const WEEKDAYS = {
  nb: ["mandag", "tirsdag", "onsdag", "torsdag", "fredag", "lørdag", "søndag"],
  en: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
} as const;

/** «Åpent til 22:00», «Stengt · åpner 10:00», «Stengt · åpner i morgen 10:00», «Stengt · åpner fredag 10:00» */
export function openStatusLabel(s: OpenStatus, lang: "nb" | "en"): string {
  const nb = lang === "nb";
  if (s.open) return nb ? `Åpent til ${s.closesAt}` : `Open until ${s.closesAt}`;
  if (s.opensAt === null) return nb ? "Stengt" : "Closed";
  const day =
    s.opensDay === "today" ? "" : s.opensDay === "tomorrow" ? (nb ? "i morgen " : "tomorrow ") : `${WEEKDAYS[lang][s.opensDay - 1]} `;
  return nb ? `Stengt · åpner ${day}${s.opensAt}` : `Closed · opens ${day}${s.opensAt}`;
}
