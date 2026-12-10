/** Norske offentlige høytidsdager («røde dager»). Datoer som «YYYY-MM-DD». */

function easter(year: number): Date {
  // Gaussisk/anonym gregoriansk algoritme
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}

const iso = (d: Date) => d.toISOString().slice(0, 10);
const plus = (d: Date, n: number) => new Date(d.getTime() + n * 86400000);

export function holidaysOfYear(year: number): Map<string, string> {
  const e = easter(year);
  return new Map([
    [`${year}-01-01`, "1. nyttårsdag"],
    [iso(plus(e, -3)), "Skjærtorsdag"],
    [iso(plus(e, -2)), "Langfredag"],
    [iso(e), "1. påskedag"],
    [iso(plus(e, 1)), "2. påskedag"],
    [`${year}-05-01`, "1. mai"],
    [`${year}-05-17`, "17. mai"],
    [iso(plus(e, 39)), "Kristi himmelfartsdag"],
    [iso(plus(e, 49)), "1. pinsedag"],
    [iso(plus(e, 50)), "2. pinsedag"],
    [`${year}-12-25`, "1. juledag"],
    [`${year}-12-26`, "2. juledag"],
  ]);
}

/** Røde dager i perioden [from, to) */
export function holidaysBetween(from: string, to: string): Map<string, string> {
  const out = new Map<string, string>();
  for (let y = Number(from.slice(0, 4)); y <= Number(to.slice(0, 4)); y++) {
    for (const [d, n] of holidaysOfYear(y)) if (d >= from && d < to) out.set(d, n);
  }
  return out;
}

export const isHoliday = (date: string) => holidaysOfYear(Number(date.slice(0, 4))).has(date);
