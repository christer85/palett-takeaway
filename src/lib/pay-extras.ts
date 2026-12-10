import "server-only";
import { createClient } from "@/lib/supabase/server";
import { addDays } from "@/lib/format";
import { isoWeekday } from "@/lib/time";
import { holidaysBetween } from "@/lib/holidays";
import { payLines, type WageType } from "@/lib/staff";

/*
 * Lønnslinjer som ikke kommer fra stempling. Beregnes som FORSLAG; leder godkjenner før eksport.
 *
 *  helligdag_fri (lønnsart 2013): rød dag der den ansatte ellers ville jobbet, men hadde fri.
 *    «Ellers ville jobbet» = jobbet samme ukedag minst 3 av de 4 foregående ukene. Timer = snittet av de dagene.
 *  sykepenger: arbeidsgiverperioden (16 kalenderdager, ftl. § 8-19). Fravær som starter innen 16 dager etter
 *    forrige sykefravær, regnes inn i samme arbeidsgiverperiode. Etter arbeidsgiverperioden betaler NAV direkte.
 *  omsorgspenger (sykt barn): de 10 første dagene per kalenderår betales av arbeidsgiver (ftl. kap. 9).
 *
 *  Dagsats = årsinntekt / 260, der årsinntekt = inntekten de 3 siste kalendermånedene før fraværet × 4
 *  (ftl. § 8-28). Betales for virkedager (man–fre), som gir samme ukebeløp uansett hvilke dager vedkommende jobber.
 *  Krav: ansatt i minst 4 uker og årsinntekt minst 0,5 G. Gjelder timelønnede; fastlønnede får vanlig lønn.
 *
 *  Reglene er lagt inn etter Claudes forståelse og må bekreftes av regnskapsfører.
 */

type Line = {
  employee_id: string;
  kind: "helligdag_fri" | "sykepenger" | "omsorgspenger";
  pay_date: string;
  minutes: number | null;
  days: number | null;
  rate_ore: number;
  amount_ore: number;
  basis: string;
  absence_id: string | null;
};

const WEEKDAY = ["", "mandag", "tirsdag", "onsdag", "torsdag", "fredag", "lørdag", "søndag"];
const kr = (ore: number) => `${new Intl.NumberFormat("nb-NO", { maximumFractionDigits: 0 }).format(ore / 100)} kr`;
const hm = (min: number) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`;
const dayDiff = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
const monthStart = (d: string) => `${d.slice(0, 7)}-01`;
const addMonths = (d: string, n: number) => {
  const [y, m] = d.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + n, 1));
  return t.toISOString().slice(0, 10);
};

export async function generatePayExtras(locationId: string, from: string, to: string) {
  const supabase = await createClient();
  const histFrom = addMonths(monthStart(addDays(from, -40)), -3);
  const [settingsQ, empsQ, contractsQ, entriesQ, absQ, wtQ, existingQ] = await Promise.all([
    supabase.from("settings").select("sick_employer_days, child_sick_employer_days, grunnbelop_ore").eq("location_id", locationId).maybeSingle(),
    supabase.from("employees").select("id, first_name, is_active, started_on").eq("location_id", locationId),
    supabase.from("contracts").select("employee_id, employment_type, hourly_wage_ore").eq("location_id", locationId).is("valid_to", null),
    supabase.from("timesheet_entries").select("employee_id, work_date, punched_in, punched_out, paid_minutes, staff_role_id").eq("location_id", locationId).gte("work_date", histFrom).lt("work_date", to),
    supabase.from("absences").select("id, employee_id, kind, starts_on, ends_on, status").eq("location_id", locationId).in("kind", ["sick", "child_sick", "vacation", "leave", "other"]).neq("status", "rejected").gte("ends_on", `${Number(from.slice(0, 4)) - 1}-01-01`).lt("starts_on", to),
    supabase.from("wage_types").select("*").eq("location_id", locationId),
    supabase.from("pay_extras").select("id, employee_id, kind, pay_date, status").eq("location_id", locationId).gte("pay_date", from).lt("pay_date", to),
  ]);
  if (settingsQ.error || existingQ.error) return { ok: false as const };
  const s = settingsQ.data;
  const agpDays = s?.sick_employer_days ?? 16;
  const childDays = s?.child_sick_employer_days ?? 10;
  const halfG = Math.round((s?.grunnbelop_ore ?? 13016000) / 2);
  const wageTypes = (wtQ.data ?? []) as unknown as WageType[];
  const entries = entriesQ.data ?? [];
  const absences = absQ.data ?? [];
  const approved = absences.filter((a) => a.status === "approved");

  const hourly = new Map((contractsQ.data ?? []).filter((c) => c.employment_type === "hourly").map((c) => [c.employee_id, c.hourly_wage_ore]));
  const emps = (empsQ.data ?? []).filter((e) => hourly.has(e.id));
  const lines: Line[] = [];

  const workedMinutes = (emp: string, date: string) => entries.filter((e) => e.employee_id === emp && e.work_date === date).reduce((n, e) => n + e.paid_minutes, 0);
  const absentOn = (emp: string, date: string) => absences.some((a) => a.employee_id === emp && a.starts_on <= date && a.ends_on >= date);

  // Inntekt de tre siste kalendermånedene før datoen → årsinntekt og dagsats
  const dailyRate = (emp: string, started: string | null, start: string) => {
    const wFrom = addMonths(monthStart(start), -3);
    const wTo = monthStart(start);
    const wage = hourly.get(emp) ?? 0;
    const earned = entries
      .filter((e) => e.employee_id === emp && e.work_date >= wFrom && e.work_date < wTo)
      .reduce((n, e) => n + payLines(e, wageTypes, wage).reduce((m, l) => m + l.amountOre, 0), 0);
    const windowDays = dayDiff(wFrom, wTo);
    const employedDays = started && started > wFrom ? Math.max(0, dayDiff(started, wTo)) : windowDays;
    const yearly = employedDays > 0 ? Math.round((earned * 365) / employedDays) : 0;
    return { yearly, rate: Math.round(yearly / 260), earned, months: `${wFrom.slice(0, 7)}–${addMonths(wTo, -1).slice(0, 7)}` };
  };
  const fourWeeks = (started: string | null, start: string) => !started || dayDiff(started, start) >= 28;

  // 1) Fri med lønn på rød dag (2013) -------------------------------------------------------
  for (const [date, name] of holidaysBetween(from, to)) {
    const wd = isoWeekday(date);
    for (const e of emps) {
      if (!e.is_active || (e.started_on && e.started_on > addDays(date, -28))) continue;
      if (workedMinutes(e.id, date) > 0 || absentOn(e.id, date)) continue;
      const prior = [7, 14, 21, 28].map((n) => workedMinutes(e.id, addDays(date, -n))).filter((m) => m > 0);
      if (prior.length < 3) continue;
      const minutes = Math.round(prior.reduce((a, b) => a + b, 0) / prior.length / 5) * 5;
      const rate = hourly.get(e.id) ?? 0;
      lines.push({
        employee_id: e.id, kind: "helligdag_fri", pay_date: date, minutes, days: null, rate_ore: rate,
        amount_ore: Math.round((minutes / 60) * rate),
        basis: `${name}. Jobbet ${prior.length} av 4 siste ${WEEKDAY[wd]}er, snitt ${hm(minutes)} t.`,
        absence_id: null,
      });
    }
  }

  // 2) Sykepenger i arbeidsgiverperioden og 3) omsorgspenger -------------------------------
  for (const e of emps) {
    const sick = approved.filter((a) => a.employee_id === e.id && a.kind === "sick").sort((a, b) => a.starts_on.localeCompare(b.starts_on));
    // Sammenhengende arbeidsgiverperioder: nytt fravær innen 16 dager etter forrige teller med
    let used = 0;
    let lastEnd: string | null = null;
    let chainStart = "";
    for (const a of sick) {
      if (!lastEnd || dayDiff(lastEnd, a.starts_on) > 16) {
        used = 0;
        chainStart = a.starts_on;
      }
      lastEnd = a.ends_on > (lastEnd ?? "") ? a.ends_on : lastEnd;
      for (let d = a.starts_on; d <= a.ends_on && used < agpDays; d = addDays(d, 1)) {
        used++;
        if (d < from || d >= to) continue;
        const wd = isoWeekday(d);
        if (wd > 5) continue;
        if (!fourWeeks(e.started_on, chainStart)) continue;
        const r = dailyRate(e.id, e.started_on, chainStart);
        if (r.yearly < halfG) continue;
        lines.push({
          employee_id: e.id, kind: "sykepenger", pay_date: d, minutes: null, days: 1, rate_ore: r.rate, amount_ore: r.rate,
          basis: `Arbeidsgiverperioden dag ${used} av ${agpDays} (fra ${chainStart}). Dagsats = årsinntekt ${kr(r.yearly)} / 260, grunnlag ${r.months}.`,
          absence_id: a.id,
        });
      }
    }

    const child = approved.filter((a) => a.employee_id === e.id && a.kind === "child_sick").sort((a, b) => a.starts_on.localeCompare(b.starts_on));
    const usedByYear = new Map<string, number>();
    for (const a of child) {
      for (let d = a.starts_on; d <= a.ends_on; d = addDays(d, 1)) {
        if (isoWeekday(d) > 5) continue;
        const y = d.slice(0, 4);
        const n = (usedByYear.get(y) ?? 0) + 1;
        usedByYear.set(y, n);
        if (n > childDays || d < from || d >= to) continue;
        if (!fourWeeks(e.started_on, a.starts_on)) continue;
        const r = dailyRate(e.id, e.started_on, a.starts_on);
        lines.push({
          employee_id: e.id, kind: "omsorgspenger", pay_date: d, minutes: null, days: 1, rate_ore: r.rate, amount_ore: r.rate,
          basis: `Sykt barn dag ${n} av ${childDays} i ${y}. Dagsats = årsinntekt ${kr(r.yearly)} / 260, grunnlag ${r.months}.`,
          absence_id: a.id,
        });
      }
    }
  }

  // Lagre: oppdater forslag, ikke rør godkjente/avviste/overførte. Fjern forslag som ikke lenger gjelder.
  const existing = existingQ.data ?? [];
  const key = (x: { employee_id: string; kind: string; pay_date: string }) => `${x.employee_id}|${x.kind}|${x.pay_date}`;
  const locked = new Set(existing.filter((x) => x.status !== "forslag").map(key));
  const upserts = lines.filter((l) => !locked.has(key(l))).map((l) => ({ ...l, location_id: locationId, status: "forslag" }));
  if (upserts.length) await supabase.from("pay_extras").upsert(upserts, { onConflict: "employee_id,kind,pay_date" });
  const wanted = new Set(lines.map(key));
  const stale = existing.filter((x) => x.status === "forslag" && !wanted.has(key(x))).map((x) => x.id);
  if (stale.length) await supabase.from("pay_extras").delete().in("id", stale);
  return { ok: true as const, count: lines.length };
}

export const EXTRA_LABEL: Record<string, string> = {
  helligdag_fri: "Fri med lønn på rød dag",
  sykepenger: "Sykepenger (arbeidsgiverperioden)",
  omsorgspenger: "Sykt barn (omsorgspenger)",
};
