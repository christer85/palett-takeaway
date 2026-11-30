// Norske formater. Beløp lagres i øre (heltall). Tidssone: Europe/Oslo.
export const TZ = "Europe/Oslo";


/** 14900 → «149 kr», 14950 → «149,50 kr» */
export function formatKr(ore: number): string {
  const kr = ore / 100;
  const text = Number.isInteger(kr)
    ? new Intl.NumberFormat("nb-NO", { maximumFractionDigits: 0 }).format(kr)
    : new Intl.NumberFormat("nb-NO", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(kr);
  return `${text} kr`;
}

/** «onsdag 25. november» */
export function formatDayLong(date: Date, locale: "nb" | "en" = "nb"): string {
  return new Intl.DateTimeFormat(locale === "nb" ? "nb-NO" : "en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: TZ,
  }).format(date);
}

/** «22:00» */
export function formatTime(date: Date): string {
  return new Intl.DateTimeFormat("nb-NO", { hour: "2-digit", minute: "2-digit", timeZone: TZ }).format(date);
}

/** Dato-delene slik de er i Oslo (uavhengig av serverens tidssone). */
export function osloParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return {
    year: Number(get("year")),
    month: Number(get("month")),
    day: Number(get("day")),
    hour: Number(get("hour")),
    minute: Number(get("minute")),
    weekday: get("weekday"), // Mon, Tue …
  };
}

/** ISO-ukenummer (norsk ukenummerering), beregnet på Oslo-dato. */
export function isoWeek(date: Date): number {
  const { year, month, day } = osloParts(date);
  const d = new Date(Date.UTC(year, month - 1, day));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

/** «+47 999 99 999» */
export function formatPhone(phone: string | null | undefined): string {
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("47") && digits.length === 10) {
    const n = digits.slice(2);
    return `+47 ${n.slice(0, 3)} ${n.slice(3, 5)} ${n.slice(5)}`;
  }
  return `+${digits}`;
}

/** UTC-tidspunktet for midnatt i Oslo for en gitt Oslo-dato. */
export function osloMidnight(year: number, month: number, day: number): Date {
  const guess = Date.UTC(year, month - 1, day);
  const p = osloParts(new Date(guess));
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  return new Date(guess - (asUtc - guess));
}

/** Start og slutt (eksklusiv) på dagens dato i Oslo, som ISO-strenger. */
export function osloTodayRange(now: Date = new Date()) {
  const { year, month, day } = osloParts(now);
  const start = osloMidnight(year, month, day);
  const end = osloMidnight(year, month, day + 1);
  return { start: start.toISOString(), end: end.toISOString() };
}

/** Norsk organisasjonsnummer: 9 siffer med kontrollsiffer (modulus 11). */
export function isValidOrgNumber(input: string): boolean {
  const d = input.replace(/\s/g, "");
  if (!/^\d{9}$/.test(d)) return false;
  const w = [3, 2, 7, 6, 5, 4, 3, 2];
  const sum = w.reduce((s, wi, i) => s + wi * Number(d[i]), 0);
  const rest = 11 - (sum % 11);
  const check = rest === 11 ? 0 : rest;
  return check !== 10 && check === Number(d[8]);
}

/** «123456789» → «123 456 789» */
export function formatOrgNumber(n: string | null | undefined): string {
  const d = (n ?? "").replace(/\D/g, "");
  return d.length === 9 ? `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` : d;
}

/** «149», «149,50», «149.5», «149 kr» → øre. Ugyldig → null. */
export function parseKr(input: string): number | null {
  const s = input.replace(/kr/i, "").replace(/\s/g, "").replace(",", ".");
  if (s === "") return null;
  if (!/^-?\d+(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(Number(s) * 100);
}

/** 14900 → «149», 14950 → «149,50» (til redigeringsfelt) */
export function oreToInput(ore: number): string {
  return ore % 100 === 0 ? String(ore / 100) : (ore / 100).toFixed(2).replace(".", ",");
}

/** 1500 basispunkter → «15 %» */
export function formatBp(bp: number): string {
  return `${new Intl.NumberFormat("nb-NO", { maximumFractionDigits: 2 }).format(bp / 100)} %`;
}

/** Dagens dato i Oslo som «YYYY-MM-DD». */
export function osloDateString(d: Date = new Date()): string {
  const p = osloParts(d);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

/** «YYYY-MM-DD» ± dager */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return t.toISOString().slice(0, 10);
}

/** «14:05» for i dag, ellers «25. nov. 14:05» */
export function formatOrderTime(iso: string, today = osloDateString()): string {
  const d = new Date(iso);
  const time = formatTime(d);
  if (osloDateString(d) === today) return time;
  return `${new Intl.DateTimeFormat("nb-NO", { day: "numeric", month: "short", timeZone: TZ }).format(d)} ${time}`;
}
