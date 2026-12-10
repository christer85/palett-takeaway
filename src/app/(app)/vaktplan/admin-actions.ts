"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/locations";
import { isManagerRole } from "@/lib/roles";

type Result = { ok: boolean; message?: string };
async function ctx(adminOnly = false) {
  const { current } = await getAccess();
  if (!current || !isManagerRole(current.role) || (adminOnly && current.role !== "full")) return null;
  return { loc: current.id, supabase: await createClient() };
}
const done = (message: string): Result => {
  revalidatePath("/vaktplan", "layout");
  revalidatePath("/min", "layout");
  return { ok: true, message };
};
const no = { ok: false, message: "Ingen tilgang." };

// Fravær (registrert av leder, godkjent med en gang) -------------------------------------
export async function addAbsence(v: { employee_id: string; kind: "vacation" | "sick" | "child_sick" | "leave" | "other"; from: string; to: string; note: string; sick_note?: "egenmelding" | "sykmelding" | null }): Promise<Result> {
  const c = await ctx();
  if (!c) return no;
  if (v.to < v.from) return { ok: false, message: "Til-dato må være etter fra-dato." };
  const days = Math.round((Date.parse(v.to) - Date.parse(v.from)) / 86400000) + 1;
  const sickNote = v.kind === "sick" ? (v.sick_note === "egenmelding" || v.sick_note === "sykmelding" ? v.sick_note : null) : null;
  if (v.kind === "sick" && !sickNote) return { ok: false, message: "Velg egenmelding eller sykmelding." };
  const { error } = await c.supabase.from("absences").insert({ location_id: c.loc, employee_id: v.employee_id, kind: v.kind, starts_on: v.from, ends_on: v.to, days, note: v.note || null, status: "approved", sick_note: sickNote });
  if (error) return { ok: false, message: "Kunne ikke registrere fraværet." };
  // Egenmelding: varsle lederen om grensene (ftl. kap. 8), men ikke stopp registreringen
  if (sickNote === "egenmelding") {
    const { data: st } = await c.supabase.from("settings").select("egenmelding_max_days, egenmelding_max_times").eq("location_id", c.loc).maybeSingle();
    const maxDays = st?.egenmelding_max_days ?? 3;
    const maxTimes = st?.egenmelding_max_times ?? 4;
    const since = new Date(Date.parse(v.from) - 365 * 86400000).toISOString().slice(0, 10);
    const { count } = await c.supabase.from("absences").select("id", { count: "exact", head: true }).eq("employee_id", v.employee_id).eq("kind", "sick").eq("sick_note", "egenmelding").gt("starts_on", since).lte("starts_on", v.from);
    const notes: string[] = [];
    if (days > maxDays) notes.push(`egenmelding gjelder maks ${maxDays} dager – lengre fravær krever sykmelding`);
    if ((count ?? 0) > maxTimes) notes.push(`dette er egenmelding nr. ${count} siste 12 måneder (grense ${maxTimes})`);
    if (notes.length) return done(`Registrert. Merk: ${notes.join(", og ")}.`);
  }
  return done("Fraværet er registrert.");
}
export async function setAbsenceStatus(id: string, status: "approved" | "rejected"): Promise<Result> {
  const c = await ctx();
  if (!c) return no;
  const { data: a, error } = await c.supabase.from("absences").update({ status }).eq("id", id).select("employee_id, starts_on, ends_on").single();
  if (error) return { ok: false, message: "Kunne ikke lagre." };
  await c.supabase.from("requests").update({ status }).eq("employee_id", a.employee_id).eq("kind", "time_off").eq("starts_on", a.starts_on).eq("ends_on", a.ends_on).eq("status", "pending");
  return done(status === "approved" ? "Godkjent." : "Avslått.");
}
export async function deleteAbsence(id: string): Promise<Result> {
  const c = await ctx();
  if (!c) return no;
  const { error } = await c.supabase.from("absences").delete().eq("id", id);
  return error ? { ok: false, message: "Kunne ikke slette." } : done("Fraværet er slettet.");
}

// Nyheter --------------------------------------------------------------------------
export async function saveNews(v: { id?: string; title: string; body: string; department_id: string | null; is_pinned: boolean }): Promise<Result> {
  const c = await ctx();
  if (!c) return no;
  if (!v.title.trim() || !v.body.trim()) return { ok: false, message: "Fyll inn tittel og tekst." };
  const row = { title: v.title.trim(), body: v.body.trim(), department_id: v.department_id, is_pinned: v.is_pinned };
  const { error } = v.id ? await c.supabase.from("news_posts").update(row).eq("id", v.id) : await c.supabase.from("news_posts").insert({ ...row, location_id: c.loc });
  if (error) return { ok: false, message: "Kunne ikke lagre." };
  if (!v.id) {
    // Varsle de som er berørt
    let q = c.supabase.from("employees").select("id").eq("location_id", c.loc).eq("is_active", true);
    if (v.department_id) {
      const { data: ids } = await c.supabase.from("employee_departments").select("employee_id").eq("department_id", v.department_id);
      q = q.in("id", (ids ?? []).map((x) => x.employee_id));
    }
    const { data: emps } = await q;
    const { notifyEmployees } = await import("@/lib/push");
    await notifyEmployees((emps ?? []).map((e) => e.id), { title: row.title, body: row.body.slice(0, 120), url: "/min" });
  }
  return done(v.id ? "Nyheten er oppdatert." : "Nyheten er publisert.");
}
export async function deleteNews(id: string): Promise<Result> {
  const c = await ctx();
  if (!c) return no;
  const { error } = await c.supabase.from("news_posts").delete().eq("id", id);
  return error ? { ok: false, message: "Kunne ikke slette." } : done("Nyheten er slettet.");
}

// Innstillinger ----------------------------------------------------------------------
export async function saveStaffSettings(v: Record<string, number | string>): Promise<Result> {
  const c = await ctx(true);
  if (!c) return { ok: false, message: "Bare Full tilgang kan endre innstillingene." };
  const allowed = ["weekly_labor_budget_ore", "labor_pct_target_bp", "tip_distribution", "punch_rounding_minutes", "break_threshold_minutes", "auto_break_minutes", "max_daily_minutes", "max_weekly_minutes", "min_daily_rest_minutes", "min_weekly_rest_minutes"];
  const patch = Object.fromEntries(Object.entries(v).filter(([k]) => allowed.includes(k)));
  for (const [k, val] of Object.entries(patch)) if (k !== "tip_distribution" && (!Number.isFinite(val) || Number(val) < 0)) return { ok: false, message: "Ugyldig verdi." };
  const { error } = await c.supabase.from("settings").update(patch as never).eq("location_id", c.loc);
  return error ? { ok: false, message: "Kunne ikke lagre." } : done("Innstillingene er lagret.");
}

type Table = "departments" | "employee_groups" | "staff_roles" | "wage_types" | "contract_templates" | "shift_templates";
const TABLES: Table[] = ["departments", "employee_groups", "staff_roles", "wage_types", "contract_templates", "shift_templates"];

/** Generisk lagring for oppslagstabellene under Innstillinger (bare Full tilgang). */
export async function saveRow(table: Table, row: Record<string, unknown>): Promise<Result> {
  const c = await ctx(true);
  if (!c || !TABLES.includes(table)) return { ok: false, message: "Bare Full tilgang kan endre dette." };
  const { id, ...rest } = row;
  if (typeof rest.name === "string" && !rest.name.trim()) return { ok: false, message: "Navn mangler." };
  const { error } = id
    ? await c.supabase.from(table).update(rest as never).eq("id", id as string)
    : await c.supabase.from(table).insert({ ...rest, location_id: c.loc } as never);
  if (error) return { ok: false, message: error.code === "23505" ? "Navnet er allerede i bruk." : "Kunne ikke lagre." };
  return done("Lagret.");
}
export async function deleteRow(table: Table, id: string): Promise<Result> {
  const c = await ctx(true);
  if (!c || !TABLES.includes(table)) return no;
  const { error } = await c.supabase.from(table).delete().eq("id", id);
  return error ? { ok: false, message: "Kan ikke slettes (er i bruk)." } : done("Slettet.");
}

export async function setDepartmentLeaders(departmentId: string, userIds: string[]): Promise<Result> {
  const c = await ctx(true);
  if (!c) return no;
  await c.supabase.from("department_leaders").delete().eq("department_id", departmentId);
  if (userIds.length) {
    const { error } = await c.supabase.from("department_leaders").insert(userIds.map((u) => ({ department_id: departmentId, user_id: u, location_id: c.loc })));
    if (error) return { ok: false, message: "Kunne ikke lagre ledere." };
  }
  return done("Ledere er lagret.");
}

/** Stempling med posisjon: av/på, butikkens koordinater og radius (bare Full tilgang). */
export async function saveGeofence(v: { enabled: boolean; lat: number | null; lng: number | null; radius: number }): Promise<Result> {
  const c = await ctx(true);
  if (!c) return { ok: false, message: "Bare Full tilgang kan endre innstillingene." };
  if (!Number.isInteger(v.radius) || v.radius < 25 || v.radius > 5000) return { ok: false, message: "Radius må være mellom 25 og 5000 meter." };
  if ((v.lat === null) !== (v.lng === null)) return { ok: false, message: "Fyll inn både breddegrad og lengdegrad." };
  if (v.lat !== null && (Math.abs(v.lat) > 90 || Math.abs(v.lng!) > 180)) return { ok: false, message: "Ugyldige koordinater." };
  if (v.enabled && v.lat === null) return { ok: false, message: "Legg inn butikkens posisjon før du slår på sjekken." };
  const { error } = await c.supabase
    .from("settings")
    .update({ punch_geofence_enabled: v.enabled, punch_lat: v.lat, punch_lng: v.lng, punch_radius_m: v.radius })
    .eq("location_id", c.loc);
  return error ? { ok: false, message: "Kunne ikke lagre." } : done(v.enabled ? "Posisjonssjekk ved stempling er slått på." : "Lagret.");
}

/** Lønnsarter og regler for helligdager og sykdom (bare Full tilgang). */
export async function savePaySettings(v: {
  holiday_wage_code: string; holiday_pct_bp: number; holiday_off_wage_code: string; sick_wage_code: string; child_sick_wage_code: string;
  sick_employer_days: number; child_sick_employer_days: number; egenmelding_max_days: number; egenmelding_max_times: number; grunnbelop_ore: number;
}): Promise<Result> {
  const c = await ctx(true);
  if (!c) return { ok: false, message: "Bare Full tilgang kan endre innstillingene." };
  const code = (x: string) => x.trim().slice(0, 20);
  const int = (x: number, min: number, max: number) => Number.isInteger(x) && x >= min && x <= max;
  if (!int(v.holiday_pct_bp, 0, 20000) || !int(v.sick_employer_days, 0, 60) || !int(v.child_sick_employer_days, 0, 60) || !int(v.egenmelding_max_days, 1, 30) || !int(v.egenmelding_max_times, 1, 20) || !int(v.grunnbelop_ore, 1, 1_000_000_000))
    return { ok: false, message: "Ugyldig verdi." };
  const { error } = await c.supabase.from("settings").update({
    holiday_wage_code: code(v.holiday_wage_code), holiday_pct_bp: v.holiday_pct_bp, holiday_off_wage_code: code(v.holiday_off_wage_code),
    sick_wage_code: code(v.sick_wage_code) || null, child_sick_wage_code: code(v.child_sick_wage_code) || null,
    sick_employer_days: v.sick_employer_days, child_sick_employer_days: v.child_sick_employer_days,
    egenmelding_max_days: v.egenmelding_max_days, egenmelding_max_times: v.egenmelding_max_times, grunnbelop_ore: v.grunnbelop_ore,
  }).eq("location_id", c.loc);
  return error ? { ok: false, message: "Kunne ikke lagre." } : done("Innstillingene er lagret.");
}
