import "server-only";
import { createClient } from "@/lib/supabase/server";
import { payLines, type WageType } from "@/lib/staff";

export type PayrollLine = {
  employeeId: string;
  tripletexNo: string;
  name: string;
  date: string;
  code: string;
  wageType: string;
  activityId: string | null;
  minutes: number;
  rateOre: number;
  amountOre: number;
  department: string;
  entryId: string;
};

/**
 * Lønnsgrunnlag for en periode: godkjente timer som ikke er overført, fordelt på lønnsarter
 * (én linje per ansatt per lønnsart per dag). Returnerer også problemer som må fikses før eksport.
 */
export async function buildPayroll(locationId: string, from: string, to: string, departmentId: string | null) {
  const supabase = await createClient();
  let q = supabase
    .from("timesheet_entries")
    .select("id, employee_id, work_date, punched_in, punched_out, paid_minutes, staff_role_id, department_id, status, export_id")
    .eq("location_id", locationId)
    .gte("work_date", from)
    .lt("work_date", to);
  if (departmentId) q = q.eq("department_id", departmentId);
  const [{ data: entries }, { data: emps }, { data: contracts }, { data: wt }, { data: deps }] = await Promise.all([
    q,
    supabase.from("employees").select("id, first_name, last_name, tripletex_no").eq("location_id", locationId),
    supabase.from("contracts").select("employee_id, hourly_wage_ore").eq("location_id", locationId).is("valid_to", null),
    supabase.from("wage_types").select("*").eq("location_id", locationId).order("sort_order"),
    supabase.from("departments").select("id, name").eq("location_id", locationId),
  ]);

  const all = entries ?? [];
  const approved = all.filter((e) => e.status === "approved" && !e.export_id);
  const pending = all.filter((e) => e.status === "pending");
  const empById = new Map((emps ?? []).map((e) => [e.id, e]));
  const wageTypes = (wt ?? []) as unknown as WageType[];

  const problems: string[] = [];
  const missingNo = [...new Set(approved.map((e) => e.employee_id))].filter((id) => !empById.get(id)?.tripletex_no);
  for (const id of missingNo) {
    const e = empById.get(id);
    problems.push(`${e ? `${e.first_name} ${e.last_name}` : "Ukjent ansatt"} mangler Tripletex-ansattnummer`);
  }
  if (pending.length) {
    const names = [...new Set(pending.map((e) => empById.get(e.employee_id)?.first_name ?? "?"))];
    problems.push(`${pending.length} timelisteføringer er ikke godkjent (${names.join(", ")})`);
  }
  if (!wageTypes.some((w) => w.kind === "base")) problems.push("Mangler lønnsart for grunnlønn (Vaktplan → Innstillinger → Lønn)");

  const lines: PayrollLine[] = [];
  for (const e of approved) {
    const emp = empById.get(e.employee_id);
    const wage = (contracts ?? []).find((c) => c.employee_id === e.employee_id)?.hourly_wage_ore ?? 0;
    for (const l of payLines(e, wageTypes, wage)) {
      const w = wageTypes.find((x) => x.id === l.wageTypeId);
      lines.push({
        employeeId: e.employee_id,
        tripletexNo: emp?.tripletex_no ?? "",
        name: emp ? `${emp.first_name} ${emp.last_name}` : "",
        date: l.date,
        code: l.code,
        wageType: l.name,
        activityId: w?.tripletex_activity_id ?? null,
        minutes: l.minutes,
        rateOre: l.rateOre,
        amountOre: l.amountOre,
        department: (deps ?? []).find((d) => d.id === e.department_id)?.name ?? "",
        entryId: e.id,
      });
    }
  }

  // Slå sammen til én linje per ansatt, lønnsart og dag
  const merged = new Map<string, PayrollLine & { entryIds: string[] }>();
  for (const l of lines) {
    const k = `${l.employeeId}|${l.code}|${l.date}`;
    const m = merged.get(k);
    if (m) {
      m.minutes += l.minutes;
      m.amountOre += l.amountOre;
      m.entryIds.push(l.entryId);
    } else merged.set(k, { ...l, entryIds: [l.entryId] });
  }
  const result = [...merged.values()].sort((a, b) => a.tripletexNo.localeCompare(b.tripletexNo) || a.date.localeCompare(b.date) || a.code.localeCompare(b.code));

  const summary = new Map<string, { tripletexNo: string; name: string; minutes: number; amountOre: number }>();
  for (const l of result) {
    const s = summary.get(l.employeeId) ?? { tripletexNo: l.tripletexNo, name: l.name, minutes: 0, amountOre: 0 };
    if (wageTypes.find((w) => w.tripletex_code === l.code)?.kind === "base") s.minutes += l.minutes;
    s.amountOre += l.amountOre;
    summary.set(l.employeeId, s);
  }

  return { lines: result, summary: [...summary.values()], problems, entryIds: approved.map((e) => e.id), pendingCount: pending.length };
}

const num = (n: number, d = 2) => n.toFixed(d).replace(".", ",");

/** CSV for import i Tripletex/Excel: semikolon, desimalkomma, UTF-8 med BOM. */
export function toCsv(p: Awaited<ReturnType<typeof buildPayroll>>, from: string, to: string) {
  const rows = [
    ["ansattnr", "navn", "dato", "lønnsart", "antall timer", "sats", "beløp", "avdeling"],
    ...p.lines.map((l) => [l.tripletexNo, l.name, l.date, l.code, num(l.minutes / 60), num(l.rateOre / 100), num(l.amountOre / 100), l.department]),
    [],
    [`Oppsummering ${from} – ${to}`],
    ["ansattnr", "navn", "", "", "timer", "", "beløp", ""],
    ...p.summary.map((s) => [s.tripletexNo, s.name, "", "", num(s.minutes / 60), "", num(s.amountOre / 100), ""]),
  ];
  const esc = (v: string) => (/[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return "﻿" + rows.map((r) => r.map((c) => esc(String(c ?? ""))).join(";")).join("\r\n");
}
