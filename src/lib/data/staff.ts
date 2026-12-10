import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/locations";
import { addDays } from "@/lib/format";
import { toUtc } from "@/lib/period";

/** Felles grunnlag for alle vaktplansider: avdelinger, funksjoner, grupper, ansatte og hvem som kan hva. */
export const getStaffContext = cache(async () => {
  const { current, userId } = await getAccess();
  const loc = current!.id;
  const supabase = await createClient();
  const [deps, leaders, roles, groups, emps, empDeps, empRoles, empGroups, contracts, settings, shiftTypes] = await Promise.all([
    supabase.from("departments").select("id, name, color, sort_order").eq("location_id", loc).order("sort_order"),
    supabase.from("department_leaders").select("department_id, user_id").eq("location_id", loc),
    supabase.from("staff_roles").select("id, name, color, sort_order, tripletex_wage_code").eq("location_id", loc).order("sort_order"),
    supabase.from("employee_groups").select("id, name, sort_order").eq("location_id", loc).order("sort_order"),
    supabase.from("employees").select("id, first_name, last_name, phone, email, is_active, started_on, user_id, tripletex_no").eq("location_id", loc).order("first_name"),
    supabase.from("employee_departments").select("employee_id, department_id, is_primary").eq("location_id", loc),
    supabase.from("employee_roles").select("employee_id, staff_role_id").eq("location_id", loc),
    supabase.from("employee_group_members").select("employee_id, group_id").eq("location_id", loc),
    // RLS: bare ledere/admin får avtaler (lønn)
    supabase.from("contracts").select("employee_id, staff_role_id, employment_type, position_pct, hourly_wage_ore").eq("location_id", loc).is("valid_to", null),
    supabase.from("settings").select("weekly_labor_budget_ore, labor_pct_target_bp, max_daily_minutes, max_weekly_minutes, min_daily_rest_minutes, min_weekly_rest_minutes, break_threshold_minutes, auto_break_minutes, tripletex_status, tip_distribution, punch_rounding_minutes, punch_geofence_enabled, punch_lat, punch_lng, punch_radius_m, holiday_wage_code, holiday_pct_bp, holiday_off_wage_code, sick_wage_code, child_sick_wage_code, sick_employer_days, child_sick_employer_days, egenmelding_max_days, egenmelding_max_times, grunnbelop_ore").eq("location_id", loc).maybeSingle(),
    supabase.from("shift_templates").select("id, name, staff_role_id, starts_time, ends_time, break_minutes").eq("location_id", loc).order("starts_time").order("name"),
  ]);

  const isAdmin = current!.role === "full";
  const managed = isAdmin
    ? (deps.data ?? []).map((d) => d.id)
    : current!.role === "leader"
      ? (leaders.data ?? []).filter((l) => l.user_id === userId).map((l) => l.department_id)
      : [];

  const employees = (emps.data ?? []).map((e) => {
    const c = (contracts.data ?? []).find((x) => x.employee_id === e.id);
    return {
      ...e,
      name: `${e.first_name} ${e.last_name}`,
      departments: (empDeps.data ?? []).filter((x) => x.employee_id === e.id).map((x) => x.department_id),
      primaryDepartment: (empDeps.data ?? []).find((x) => x.employee_id === e.id && x.is_primary)?.department_id ?? null,
      roles: (empRoles.data ?? []).filter((x) => x.employee_id === e.id).map((x) => x.staff_role_id),
      groups: (empGroups.data ?? []).filter((x) => x.employee_id === e.id).map((x) => x.group_id),
      contract: c ?? null,
    };
  });

  const s = settings.data;
  return {
    locationId: loc,
    userId: userId!,
    isAdmin,
    canPlan: managed.length > 0,
    managedDepartments: managed,
    myEmployeeId: employees.find((e) => e.user_id === userId)?.id ?? null,
    departments: deps.data ?? [],
    leaders: leaders.data ?? [],
    roles: roles.data ?? [],
    groups: groups.data ?? [],
    /** Vakttyper: faste vakter med tid, pause og funksjon */
    shiftTypes: (shiftTypes.data ?? []).map((t) => ({ ...t, start: t.starts_time.slice(0, 5), end: t.ends_time.slice(0, 5) })),
    employees,
    settings: {
      weekly_labor_budget_ore: s?.weekly_labor_budget_ore ?? 0,
      labor_pct_target_bp: s?.labor_pct_target_bp ?? 3000,
      max_daily_minutes: s?.max_daily_minutes ?? 540,
      max_weekly_minutes: s?.max_weekly_minutes ?? 2400,
      min_daily_rest_minutes: s?.min_daily_rest_minutes ?? 660,
      min_weekly_rest_minutes: s?.min_weekly_rest_minutes ?? 2100,
      break_threshold_minutes: s?.break_threshold_minutes ?? 330,
      auto_break_minutes: s?.auto_break_minutes ?? 30,
      tripletex_status: s?.tripletex_status ?? "not_connected",
      tip_distribution: s?.tip_distribution ?? "hours",
      punch_rounding_minutes: s?.punch_rounding_minutes ?? 0,
      punch_geofence_enabled: s?.punch_geofence_enabled ?? false,
      punch_lat: s?.punch_lat === null || s?.punch_lat === undefined ? null : Number(s.punch_lat),
      punch_lng: s?.punch_lng === null || s?.punch_lng === undefined ? null : Number(s.punch_lng),
      punch_radius_m: s?.punch_radius_m ?? 150,
      holiday_wage_code: s?.holiday_wage_code ?? "2004",
      holiday_pct_bp: s?.holiday_pct_bp ?? 4000,
      holiday_off_wage_code: s?.holiday_off_wage_code ?? "2013",
      sick_wage_code: s?.sick_wage_code ?? "",
      child_sick_wage_code: s?.child_sick_wage_code ?? "",
      sick_employer_days: s?.sick_employer_days ?? 16,
      child_sick_employer_days: s?.child_sick_employer_days ?? 10,
      egenmelding_max_days: s?.egenmelding_max_days ?? 3,
      egenmelding_max_times: s?.egenmelding_max_times ?? 4,
      grunnbelop_ore: s?.grunnbelop_ore ?? 13016000,
    },
  };
});

export type StaffContext = Awaited<ReturnType<typeof getStaffContext>>;
export type StaffEmployee = StaffContext["employees"][number];

const SHIFT_COLS = "id, employee_id, staff_role_id, department_id, starts_at, ends_at, break_minutes, note, is_published";

/**
 * Vakter, tilgjengelighet og fravær for en uke (pluss dagen før/etter for hviletidssjekk).
 * For ledere legges upubliserte endringer (shift_drafts) over de publiserte vaktene:
 * changed = endret og ikke publisert, deleted = slettes ved publisering, original = det de ansatte ser nå.
 */
export async function getWeek(locationId: string, monday: string) {
  const supabase = await createClient();
  const from = toUtc(addDays(monday, -1));
  const to = toUtc(addDays(monday, 8));
  const [shifts, drafts, avail, abs, templates] = await Promise.all([
    supabase.from("shifts").select(SHIFT_COLS).eq("location_id", locationId).gte("starts_at", from).lt("starts_at", to).order("starts_at"),
    // RLS: bare ledere får rader her
    supabase.from("shift_drafts").select("shift_id, employee_id, staff_role_id, department_id, starts_at, ends_at, break_minutes, note, is_deleted").eq("location_id", locationId),
    supabase.from("availability").select("id, employee_id, starts_at, ends_at, reason").eq("location_id", locationId).lt("starts_at", to).gt("ends_at", from),
    supabase.from("absences").select("id, employee_id, kind, starts_on, ends_on, status").eq("location_id", locationId).lte("starts_on", addDays(monday, 6)).gte("ends_on", monday),
    supabase.from("schedule_templates").select("id, name, department_id, shifts").eq("location_id", locationId).order("created_at", { ascending: false }),
  ]);
  const list = shifts.data ?? [];
  const draftList = drafts.data ?? [];
  // Vakter som er flyttet inn i uka fra en annen uke
  const missing = draftList.filter((d) => d.starts_at >= from && d.starts_at < to && !list.some((s) => s.id === d.shift_id)).map((d) => d.shift_id);
  if (missing.length) {
    const { data } = await supabase.from("shifts").select(SHIFT_COLS).in("id", missing);
    list.push(...(data ?? []));
  }
  const byId = new Map(draftList.map((d) => [d.shift_id, d]));
  const merged = list
    .map((s) => {
      const d = byId.get(s.id);
      if (!d) return { ...s, changed: false, deleted: false, original: null };
      return {
        ...s,
        employee_id: d.employee_id,
        staff_role_id: d.staff_role_id,
        department_id: d.department_id,
        starts_at: d.starts_at,
        ends_at: d.ends_at,
        break_minutes: d.break_minutes,
        note: d.note,
        changed: true,
        deleted: d.is_deleted,
        original: { employee_id: s.employee_id, starts_at: s.starts_at, ends_at: s.ends_at },
      };
    })
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  return {
    shifts: merged,
    availability: avail.data ?? [],
    absences: abs.data ?? [],
    templates: templates.data ?? [],
  };
}

export type WeekData = Awaited<ReturnType<typeof getWeek>>;
