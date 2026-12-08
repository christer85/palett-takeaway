import { getPrefs } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { getStaffContext } from "@/lib/data/staff";
import { buildPayroll } from "@/lib/payroll";
import { addDays, osloDateString } from "@/lib/format";
import { toUtc } from "@/lib/period";
import { TimesheetsView } from "./TimesheetsView";

export const metadata = { title: "Timelister" };

/** Lønnsperiode (1.–15. eller 16.–månedsslutt) som inneholder datoen */
function payPeriod(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  const mm = String(m).padStart(2, "0");
  if (d <= 15) return { from: `${y}-${mm}-01`, to: `${y}-${mm}-16` };
  const next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
  return { from: `${y}-${mm}-16`, to: next };
}

export default async function TimesheetsPage({ searchParams }: PageProps<"/vaktplan/timelister">) {
  const sp = await searchParams;
  const str = (v: unknown) => (typeof v === "string" ? v : undefined);
  const today = osloDateString();
  const def = payPeriod(addDays(payPeriod(today).from, -1)); // forrige lønnsperiode
  const from = /^\d{4}-\d{2}-\d{2}$/.test(str(sp.fra) ?? "") ? str(sp.fra)! : def.from;
  const to = /^\d{4}-\d{2}-\d{2}$/.test(str(sp.til) ?? "") ? addDays(str(sp.til)!, 1) : def.to;
  const tab = (["timer", "stemplinger", "lonn", "rapporter"] as const).find((t) => t === sp.fane) ?? "timer";

  const ctx = await getStaffContext();
  const dep = str(sp.avdeling) && ctx.managedDepartments.includes(str(sp.avdeling)!) ? str(sp.avdeling)! : null;
  const supabase = await createClient();
  // Hold timelistene oppdatert fra stemplinger før visning
  if (ctx.canPlan) await supabase.rpc("generate_timesheets", { loc: ctx.locationId, p_from: from, p_to: to });

  let q = supabase
    .from("timesheet_entries")
    .select("id, employee_id, shift_id, punch_id, department_id, staff_role_id, work_date, planned_start, planned_end, punched_in, punched_out, unpaid_break_minutes, paid_minutes, status, note, approved_at, actual_in, actual_out, flags")
    .eq("location_id", ctx.locationId)
    .gte("work_date", from)
    .lt("work_date", to)
    .order("work_date");
  if (dep) q = q.eq("department_id", dep);
  const [entries, punches, exports, payroll] = await Promise.all([
    q,
    supabase.from("punches").select("id, employee_id, shift_id, punched_in_at, punched_out_at, break_minutes, status, in_geo, in_distance_m, in_accuracy_m, out_geo, out_distance_m, out_accuracy_m").eq("location_id", ctx.locationId).gte("punched_in_at", toUtc(from)).lt("punched_in_at", toUtc(to)).order("punched_in_at", { ascending: false }),
    supabase.from("payroll_exports").select("id, period_from, period_to, kind, status, line_count, total_minutes, error, created_at").eq("location_id", ctx.locationId).order("created_at", { ascending: false }).limit(10),
    tab === "lonn" ? buildPayroll(ctx.locationId, from, to, dep) : Promise.resolve(null),
  ]);

  const { dict } = await getPrefs();
  return (
    <TimesheetsView
      crumbs={[dict.nav.vaktplan, dict.nav.timelister]}
      ctx={ctx}
      from={from}
      to={addDays(to, -1)}
      departmentId={dep}
      tab={tab}
      entries={entries.data ?? []}
      punches={punches.data ?? []}
      exports={exports.data ?? []}
      payroll={payroll}
      presets={[
        { label: "Forrige lønnsperiode", ...def },
        { label: "Denne lønnsperioden", ...payPeriod(today) },
      ]}
    />
  );
}
