// Felles logikk for vaktplanen: typer, arbeidsmiljøloven (AML) og lønnskostnad. Brukes på server og klient.
import { addDays } from "./format";
import { isoWeekday, minutes, osloDate, osloTime } from "./time";

export type PlanShift = {
  id: string;
  employee_id: string | null;
  staff_role_id: string | null;
  department_id: string | null;
  starts_at: string;
  ends_at: string;
  break_minutes: number;
  note: string | null;
  is_published: boolean;
  /** Publisert vakt med endringer som ikke er publisert */
  changed?: boolean;
  /** Publisert vakt som slettes når endringene publiseres */
  deleted?: boolean;
  /** Det de ansatte ser nå (for endrede vakter) */
  original?: { employee_id: string | null; starts_at: string; ends_at: string } | null;
};

export type AmlRules = {
  max_daily_minutes: number;
  max_weekly_minutes: number;
  min_daily_rest_minutes: number;
  min_weekly_rest_minutes: number;
};

export const paidMinutes = (s: Pick<PlanShift, "starts_at" | "ends_at" | "break_minutes">) =>
  Math.max(0, minutes(s.starts_at, s.ends_at) - s.break_minutes);

/**
 * Sjekker arbeidsmiljøloven per ansatt for uka som starter «monday»:
 * døgnhvile (11 t mellom vakter), maks arbeidstid per dag og uke, og sammenhengende ukehvile (35 t).
 * Returnerer advarsler per vakt og per ansatt. Vakter fra dagene rundt uka tas med for hviletid.
 */
export function checkAml(shifts: PlanShift[], monday: string, rules: AmlRules) {
  const byShift = new Map<string, string[]>();
  const byEmployee = new Map<string, string[]>();
  const add = (m: Map<string, string[]>, k: string, msg: string) => m.set(k, [...(m.get(k) ?? []), msg]);
  const weekStart = monday;
  const weekEnd = addDays(monday, 7);

  const perEmp = new Map<string, PlanShift[]>();
  for (const s of shifts) if (s.employee_id) perEmp.set(s.employee_id, [...(perEmp.get(s.employee_id) ?? []), s]);

  for (const [emp, list] of perEmp) {
    const sorted = [...list].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
    const inWeek = sorted.filter((s) => osloDate(s.starts_at) >= weekStart && osloDate(s.starts_at) < weekEnd);

    for (let i = 1; i < sorted.length; i++) {
      const prev = sorted[i - 1];
      const cur = sorted[i];
      const rest = minutes(prev.ends_at, cur.starts_at);
      if (rest < 0) add(byShift, cur.id, `Overlapper med vakt ${osloTime(prev.starts_at)}–${osloTime(prev.ends_at)}`);
      else if (rest < rules.min_daily_rest_minutes && osloDate(cur.starts_at) !== osloDate(prev.starts_at))
        add(byShift, cur.id, `Bare ${Math.floor(rest / 60)} t hvile siden forrige vakt (krav ${rules.min_daily_rest_minutes / 60} t)`);
    }

    const perDay = new Map<string, number>();
    for (const s of inWeek) perDay.set(osloDate(s.starts_at), (perDay.get(osloDate(s.starts_at)) ?? 0) + paidMinutes(s));
    for (const [day, min] of perDay)
      if (min > rules.max_daily_minutes)
        for (const s of inWeek.filter((x) => osloDate(x.starts_at) === day)) add(byShift, s.id, `${Math.round(min / 6) / 10} t denne dagen (maks ${rules.max_daily_minutes / 60} t)`);

    const week = inWeek.reduce((n, s) => n + paidMinutes(s), 0);
    if (week > rules.max_weekly_minutes) add(byEmployee, emp, `${Math.round(week / 6) / 10} t denne uka (maks ${rules.max_weekly_minutes / 60} t)`);

    // Lengste sammenhengende fri i uka
    if (inWeek.length) {
      const startMs = new Date(`${weekStart}T00:00:00+01:00`).getTime();
      const endMs = new Date(`${weekEnd}T00:00:00+01:00`).getTime();
      let cursor = startMs;
      let longest = 0;
      for (const s of sorted) {
        const a = new Date(s.starts_at).getTime();
        const b = new Date(s.ends_at).getTime();
        if (b < startMs || a > endMs) continue;
        longest = Math.max(longest, a - cursor);
        cursor = Math.max(cursor, b);
      }
      longest = Math.max(longest, endMs - cursor);
      if (longest / 60000 < rules.min_weekly_rest_minutes) add(byEmployee, emp, `Mangler ${rules.min_weekly_rest_minutes / 60} t sammenhengende ukehvile`);
    }
  }
  return { byShift, byEmployee };
}

/** Lønnskostnad for vakter (timelønn × betalte timer). Faste ansatte regnes med timelønn fra avtalen. */
export function laborCost(shifts: PlanShift[], wageByEmployee: Map<string, number>) {
  return shifts.reduce((sum, s) => (s.employee_id ? sum + Math.round((paidMinutes(s) / 60) * (wageByEmployee.get(s.employee_id) ?? 0)) : sum), 0);
}

export type WageType = {
  id: string;
  name: string;
  kind: "base" | "supplement";
  tripletex_code: string;
  tripletex_activity_id: string | null;
  staff_role_id: string | null;
  weekdays: number[];
  from_time: string | null;
  to_time: string | null;
  rate_ore: number | null;
};

/** Minutter innenfor et tidsvindu (fra/til klokkeslett) for en arbeidsperiode samme dag. */
function overlapMinutes(startIso: string, endIso: string, date: string, from: string | null, to: string | null) {
  if (!from || !to) return minutes(startIso, endIso);
  const s = toMin(osloTime(startIso));
  let e = toMin(osloTime(endIso));
  if (osloDate(endIso) !== date) e += 1440;
  const f = toMin(from);
  const t = toMin(to) === 1439 ? 1440 : toMin(to);
  return Math.max(0, Math.min(e, t) - Math.max(s, f));
}
const toMin = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

export type PayLine = { date: string; wageTypeId: string; code: string; name: string; minutes: number; rateOre: number; amountOre: number };

/**
 * Lønnslinjer for én godkjent timelisteoppføring: grunnlønn for betalte timer, pluss tillegg som
 * gjelder ukedagen og tidsrommet. Ubetalt pause trekkes fra grunnlønn; tillegg regnes på arbeidstiden.
 */
export function payLines(
  entry: { work_date: string; punched_in: string | null; punched_out: string | null; paid_minutes: number; staff_role_id: string | null },
  wageTypes: WageType[],
  hourlyWageOre: number,
): PayLine[] {
  const lines: PayLine[] = [];
  if (!entry.paid_minutes) return lines;
  const wd = isoWeekday(entry.work_date);
  const base =
    wageTypes.find((w) => w.kind === "base" && w.staff_role_id && w.staff_role_id === entry.staff_role_id) ??
    wageTypes.find((w) => w.kind === "base" && !w.staff_role_id);
  if (base) {
    const rate = base.rate_ore ?? hourlyWageOre;
    lines.push({ date: entry.work_date, wageTypeId: base.id, code: base.tripletex_code, name: base.name, minutes: entry.paid_minutes, rateOre: rate, amountOre: Math.round((entry.paid_minutes / 60) * rate) });
  }
  if (entry.punched_in && entry.punched_out) {
    for (const w of wageTypes.filter((x) => x.kind === "supplement" && x.weekdays.includes(wd) && (!x.staff_role_id || x.staff_role_id === entry.staff_role_id))) {
      const min = Math.min(entry.paid_minutes, overlapMinutes(entry.punched_in, entry.punched_out, entry.work_date, w.from_time?.slice(0, 5) ?? null, w.to_time?.slice(0, 5) ?? null));
      if (min > 0) {
        const rate = w.rate_ore ?? 0;
        lines.push({ date: entry.work_date, wageTypeId: w.id, code: w.tripletex_code, name: w.name, minutes: min, rateOre: rate, amountOre: Math.round((min / 60) * rate) });
      }
    }
  }
  return lines;
}

export type Unavailable = { employee_id: string; starts_at: string; ends_at: string; reason?: string | null };
export type AbsenceLite = { employee_id: string; starts_on: string; ends_on: string; status: string; kind: string };

export const overlaps = (a1: string, a2: string, b1: string, b2: string) => a1 < b2 && b1 < a2;

/**
 * Regelbasert forslag til bemanning av ledige vakter («autoplanlegging»):
 * kandidaten må høre til avdelingen, kunne funksjonen, være tilgjengelig, ikke ha fravær eller annen vakt,
 * og vakten må ikke bryte AML-reglene. Blant kandidatene velges den med færrest timer i uka.
 */
export function suggestAssignments(params: {
  open: PlanShift[];
  shifts: PlanShift[];
  employees: { id: string; name: string; is_active: boolean; departments: string[]; roles: string[]; position_pct?: number }[];
  unavailable: Unavailable[];
  absences: AbsenceLite[];
  monday: string;
  rules: AmlRules;
}) {
  const planned = [...params.shifts];
  const result: { shiftId: string; employeeId: string; employeeName: string; reason: string }[] = [];
  const weekMinutes = (emp: string) =>
    planned.filter((s) => s.employee_id === emp && osloDate(s.starts_at) >= params.monday && osloDate(s.starts_at) < addDays(params.monday, 7)).reduce((n, s) => n + paidMinutes(s), 0);

  for (const shift of [...params.open].sort((a, b) => a.starts_at.localeCompare(b.starts_at))) {
    const day = osloDate(shift.starts_at);
    const candidates = params.employees
      .filter((e) => e.is_active)
      .filter((e) => !shift.department_id || e.departments.includes(shift.department_id))
      .filter((e) => !shift.staff_role_id || e.roles.includes(shift.staff_role_id))
      .filter((e) => !params.unavailable.some((u) => u.employee_id === e.id && overlaps(u.starts_at, u.ends_at, shift.starts_at, shift.ends_at)))
      .filter((e) => !params.absences.some((a) => a.employee_id === e.id && a.status !== "rejected" && a.starts_on <= day && a.ends_on >= day))
      .filter((e) => {
        const trial = [...planned.filter((s) => s.id !== shift.id), { ...shift, employee_id: e.id }];
        const aml = checkAml(trial, params.monday, params.rules);
        return !aml.byShift.get(shift.id)?.length && !aml.byEmployee.get(e.id)?.length;
      })
      .map((e) => ({ e, min: weekMinutes(e.id) }))
      .sort((a, b) => a.min - b.min);

    const pick = candidates[0];
    if (pick) {
      result.push({ shiftId: shift.id, employeeId: pick.e.id, employeeName: pick.e.name, reason: `${Math.round(pick.min / 6) / 10} t planlagt fra før` });
      const idx = planned.findIndex((s) => s.id === shift.id);
      if (idx >= 0) planned[idx] = { ...shift, employee_id: pick.e.id };
      else planned.push({ ...shift, employee_id: pick.e.id });
    }
  }
  return result;
}
