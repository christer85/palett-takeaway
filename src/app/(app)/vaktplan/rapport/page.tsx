import { getPrefs } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { getStaffContext } from "@/lib/data/staff";
import { addDays, osloDateString } from "@/lib/format";
import { toUtc } from "@/lib/period";
import { paidMinutes } from "@/lib/staff";
import { osloDate } from "@/lib/time";
import { ReportView, type ReportRow } from "./ReportView";

export const metadata = { title: "Rapport" };

type SP = Promise<Record<string, string | string[] | undefined>>;

const dayDiff = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

/** Samlet rapport per medarbeider: timer, lønnskostnad og fravær for en måned eller et år. */
export default async function ReportPage({ searchParams }: { searchParams: SP }) {
  const { dict } = await getPrefs();
  const sp = await searchParams;
  const ctx = await getStaffContext();
  const today = osloDateString();

  // Periode: ?maned=2026-12 (standard: denne måneden) eller ?aar=2026
  const year = typeof sp.aar === "string" && /^\d{4}$/.test(sp.aar) ? sp.aar : null;
  const month = !year && typeof sp.maned === "string" && /^\d{4}-\d{2}$/.test(sp.maned) ? sp.maned : today.slice(0, 7);
  const from = year ? `${year}-01-01` : `${month}-01`;
  const to = year ? `${Number(year) + 1}-01-01` : addDays(`${month}-28`, 4).slice(0, 7) + "-01"; // første dag etter perioden
  const dep = typeof sp.avdeling === "string" && ctx.managedDepartments.includes(sp.avdeling) ? sp.avdeling : null;

  const supabase = await createClient();
  const [shifts, entries, absences] = await Promise.all([
    supabase.from("shifts").select("employee_id, department_id, starts_at, ends_at, break_minutes").eq("location_id", ctx.locationId).eq("is_published", true).not("employee_id", "is", null).gte("starts_at", toUtc(from)).lt("starts_at", toUtc(to)),
    supabase.from("timesheet_entries").select("employee_id, department_id, work_date, paid_minutes, flags").eq("location_id", ctx.locationId).gte("work_date", from).lt("work_date", to),
    // RLS: ledere ser bare fravær for ansatte i egne avdelinger
    supabase.from("absences").select("employee_id, kind, starts_on, ends_on, days, status").eq("location_id", ctx.locationId).neq("status", "rejected").lt("starts_on", to).gte("ends_on", from),
  ]);

  const inDep = (d: string | null) => (dep ? d === dep : !d || ctx.managedDepartments.includes(d));
  const rows = new Map<string, ReportRow>();
  const row = (id: string) => {
    let r = rows.get(id);
    if (!r) {
      const e = ctx.employees.find((x) => x.id === id);
      r = { id, name: e?.name ?? "Ukjent", planned: 0, worked: 0, workDays: 0, cost: 0, open: 0, sick: 0, childSick: 0, vacation: 0, other: 0 };
      rows.set(id, r);
    }
    return r;
  };
  const employeeOk = (id: string) => {
    const e = ctx.employees.find((x) => x.id === id);
    if (!e) return false;
    return dep ? e.departments.includes(dep) : e.departments.some((d) => ctx.managedDepartments.includes(d)) || ctx.isAdmin;
  };

  for (const s of shifts.data ?? []) if (s.employee_id && inDep(s.department_id)) row(s.employee_id).planned += paidMinutes(s);

  const days = new Map<string, Set<string>>();
  for (const t of entries.data ?? []) {
    if (!inDep(t.department_id)) continue;
    const r = row(t.employee_id);
    r.worked += t.paid_minutes;
    if ((t.flags ?? []).length) r.open++;
    if (t.paid_minutes > 0) days.set(t.employee_id, (days.get(t.employee_id) ?? new Set()).add(t.work_date));
  }
  for (const [id, set] of days) row(id).workDays = set.size;

  for (const a of absences.data ?? []) {
    if (!employeeOk(a.employee_id)) continue;
    // Dager innenfor perioden. Har fraværet et antall dager (f.eks. ferie uten helg), fordeles det forholdsmessig.
    const total = dayDiff(a.starts_on, a.ends_on) + 1;
    const s = a.starts_on < from ? from : a.starts_on;
    const e = a.ends_on >= to ? addDays(to, -1) : a.ends_on;
    const inside = Math.max(0, dayDiff(s, e) + 1);
    const n = a.days !== null ? (Number(a.days) * inside) / total : inside;
    const r = row(a.employee_id);
    if (a.kind === "sick") r.sick += n;
    else if (a.kind === "child_sick") r.childSick += n;
    else if (a.kind === "vacation") r.vacation += n;
    else r.other += n;
  }

  for (const r of rows.values()) {
    const wage = ctx.employees.find((e) => e.id === r.id)?.contract?.hourly_wage_ore ?? 0;
    r.cost = Math.round((r.worked / 60) * wage);
  }
  const list = [...rows.values()].filter((r) => employeeOk(r.id)).sort((a, b) => a.name.localeCompare(b.name, "nb"));

  return (
    <ReportView
      crumbs={[dict.nav.vaktplan, dict.nav.rapport]}
      rows={list}
      period={year ? { kind: "aar", value: year } : { kind: "maned", value: month }}
      departmentId={dep}
      departments={ctx.departments.filter((d) => ctx.managedDepartments.includes(d.id)).map((d) => ({ id: d.id, name: d.name }))}
      upToToday={to > today ? osloDate(new Date().toISOString()) : null}
    />
  );
}
