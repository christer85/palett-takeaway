"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/locations";
import { addDays } from "@/lib/format";
import { toUtc } from "@/lib/period";
import { isoWeekday, osloDate, osloTime, shiftRange } from "@/lib/time";
import { notifyEmployees } from "@/lib/push";

export type Result = { ok: boolean; message?: string; count?: number };
const fail = (message: string): Result => ({ ok: false, message });

async function ctx() {
  const { current } = await getAccess();
  if (!current) return null;
  return { loc: current.id, role: current.role, supabase: await createClient() };
}
const refresh = () => revalidatePath("/vaktplan", "layout");
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

// Vakter ---------------------------------------------------------------------------

export type ShiftInput = {
  id?: string;
  employee_id: string | null;
  staff_role_id: string | null;
  department_id: string;
  date: string;
  start: string;
  end: string;
  break_minutes: number;
  note: string | null;
};

export async function saveShift(input: ShiftInput): Promise<Result> {
  const c = await ctx();
  if (!c) return fail("Ingen tilgang.");
  if (!input.department_id) return fail("Velg avdeling.");
  if (!TIME.test(input.start) || !TIME.test(input.end) || input.start === input.end) return fail("Ugyldig tidsrom.");
  if (!Number.isInteger(input.break_minutes) || input.break_minutes < 0 || input.break_minutes > 240) return fail("Ugyldig pause.");
  const range = shiftRange(input.date, input.start, input.end);
  const row = {
    location_id: c.loc,
    employee_id: input.employee_id,
    staff_role_id: input.staff_role_id,
    department_id: input.department_id,
    ...range,
    break_minutes: input.break_minutes,
    note: input.note?.trim() || null,
  };
  // Endringer gjør vakten til utkast igjen, så den må publiseres på nytt
  const { error } = input.id
    ? await c.supabase.from("shifts").update({ ...row, is_published: false }).eq("id", input.id)
    : await c.supabase.from("shifts").insert({ ...row, is_published: false });
  if (error) return fail(error.code === "42501" ? "Du kan bare planlegge i avdelinger du leder." : "Kunne ikke lagre vakten.");
  refresh();
  return { ok: true, message: input.id ? "Vakten er lagret som utkast." : "Vakten er lagt til som utkast." };
}

export async function deleteShift(id: string): Promise<Result> {
  const c = await ctx();
  if (!c) return fail("Ingen tilgang.");
  const { error } = await c.supabase.from("shifts").delete().eq("id", id);
  if (error) return fail("Kunne ikke slette vakten.");
  refresh();
  return { ok: true, message: "Vakten er slettet." };
}

/** Dra-og-slipp: flytt (eller kopier) vakten til en annen dag og/eller ansatt, med samme klokkeslett. */
export async function moveShift(id: string, date: string, employeeId: string | null | undefined, copy = false): Promise<Result> {
  const c = await ctx();
  if (!c) return fail("Ingen tilgang.");
  const { data: s } = await c.supabase.from("shifts").select("*").eq("id", id).single();
  if (!s) return fail("Fant ikke vakten.");
  const range = shiftRange(date, osloTime(s.starts_at), osloTime(s.ends_at));
  const patch = { ...range, employee_id: employeeId === undefined ? s.employee_id : employeeId, is_published: false };
  const { error } = copy
    ? await c.supabase.from("shifts").insert({
        location_id: s.location_id,
        staff_role_id: s.staff_role_id,
        department_id: s.department_id,
        break_minutes: s.break_minutes,
        note: s.note,
        ...patch,
      })
    : await c.supabase.from("shifts").update(patch).eq("id", id);
  if (error) return fail("Kunne ikke flytte vakten.");
  refresh();
  return { ok: true, message: copy ? "Vakten er kopiert." : "Vakten er flyttet." };
}

/** Publiserer alle utkast i uka (eventuelt bare én avdeling) og varsler de ansatte. */
export async function publishWeek(monday: string, departmentId: string | null): Promise<Result> {
  const c = await ctx();
  if (!c) return fail("Ingen tilgang.");
  let q = c.supabase
    .from("shifts")
    .update({ is_published: true })
    .eq("location_id", c.loc)
    .eq("is_published", false)
    .gte("starts_at", toUtc(monday))
    .lt("starts_at", toUtc(addDays(monday, 7)));
  if (departmentId) q = q.eq("department_id", departmentId);
  const { data, error } = await q.select("employee_id");
  if (error) return fail("Kunne ikke publisere.");
  const emps = (data ?? []).map((d) => d.employee_id).filter((x): x is string => !!x);
  await notifyEmployees(emps, { title: "Ny vaktplan", body: `Vaktplanen for uke ${weekNo(monday)} er publisert.`, url: "/min" });
  refresh();
  return { ok: true, count: data?.length ?? 0, message: `${data?.length ?? 0} vakter er publisert.` };
}

function weekNo(monday: string) {
  const d = new Date(`${monday}T12:00:00Z`);
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 3));
  const j = new Date(Date.UTC(t.getUTCFullYear(), 0, 4));
  return 1 + Math.round(((t.getTime() - j.getTime()) / 86400000 - 3 + ((j.getUTCDay() + 6) % 7)) / 7);
}

/** Kopierer uka til neste uke som utkast (uten å røre vakter som finnes der fra før). */
export async function copyWeek(monday: string, departmentId: string | null, toMonday: string): Promise<Result> {
  const c = await ctx();
  if (!c) return fail("Ingen tilgang.");
  let q = c.supabase.from("shifts").select("*").eq("location_id", c.loc).gte("starts_at", toUtc(monday)).lt("starts_at", toUtc(addDays(monday, 7)));
  if (departmentId) q = q.eq("department_id", departmentId);
  const { data } = await q;
  if (!data?.length) return fail("Uka har ingen vakter å kopiere.");
  const offset = Math.round((Date.parse(toMonday) - Date.parse(monday)) / 86400000);
  const rows = data.map((s) => ({
    location_id: c.loc,
    employee_id: s.employee_id,
    staff_role_id: s.staff_role_id,
    department_id: s.department_id,
    break_minutes: s.break_minutes,
    note: s.note,
    is_published: false,
    ...shiftRange(addDays(osloDate(s.starts_at), offset), osloTime(s.starts_at), osloTime(s.ends_at)),
  }));
  const { error } = await c.supabase.from("shifts").insert(rows);
  if (error) return fail("Kunne ikke kopiere uka.");
  refresh();
  return { ok: true, message: `${rows.length} vakter er kopiert som utkast.` };
}

// Maler --------------------------------------------------------------------------

export async function saveTemplate(name: string, monday: string, departmentId: string | null): Promise<Result> {
  const c = await ctx();
  if (!c) return fail("Ingen tilgang.");
  if (!name.trim()) return fail("Gi malen et navn.");
  let q = c.supabase.from("shifts").select("*").eq("location_id", c.loc).gte("starts_at", toUtc(monday)).lt("starts_at", toUtc(addDays(monday, 7)));
  if (departmentId) q = q.eq("department_id", departmentId);
  const { data } = await q;
  if (!data?.length) return fail("Uka har ingen vakter.");
  const shifts = data.map((s) => ({
    weekday: isoWeekday(osloDate(s.starts_at)),
    start: osloTime(s.starts_at),
    end: osloTime(s.ends_at),
    break_minutes: s.break_minutes,
    staff_role_id: s.staff_role_id,
    department_id: s.department_id,
    employee_id: s.employee_id,
  }));
  const { error } = await c.supabase.from("schedule_templates").insert({ location_id: c.loc, name: name.trim(), department_id: departmentId, shifts });
  if (error) return fail("Kunne ikke lagre malen.");
  refresh();
  return { ok: true, message: `Malen «${name.trim()}» er lagret med ${shifts.length} vakter.` };
}

export async function applyTemplate(templateId: string, monday: string, withEmployees: boolean): Promise<Result> {
  const c = await ctx();
  if (!c) return fail("Ingen tilgang.");
  const { data: t } = await c.supabase.from("schedule_templates").select("shifts").eq("id", templateId).single();
  const list = (t?.shifts ?? []) as { weekday: number; start: string; end: string; break_minutes: number; staff_role_id: string | null; department_id: string | null; employee_id: string | null }[];
  if (!list.length) return fail("Malen er tom.");
  const rows = list.map((s) => ({
    location_id: c.loc,
    employee_id: withEmployees ? s.employee_id : null,
    staff_role_id: s.staff_role_id,
    department_id: s.department_id,
    break_minutes: s.break_minutes,
    is_published: false,
    ...shiftRange(addDays(monday, s.weekday - 1), s.start, s.end),
  }));
  const { error } = await c.supabase.from("shifts").insert(rows);
  if (error) return fail("Kunne ikke bruke malen.");
  refresh();
  return { ok: true, message: `${rows.length} vakter er lagt inn som utkast.` };
}

export async function deleteTemplate(id: string): Promise<Result> {
  const c = await ctx();
  if (!c) return fail("Ingen tilgang.");
  const { error } = await c.supabase.from("schedule_templates").delete().eq("id", id);
  if (error) return fail("Kunne ikke slette malen.");
  refresh();
  return { ok: true, message: "Malen er slettet." };
}

/** Bruker forslagene fra autoplanleggingen: setter ansatt på ledige vakter. */
export async function assignShifts(assignments: { shiftId: string; employeeId: string }[]): Promise<Result> {
  const c = await ctx();
  if (!c) return fail("Ingen tilgang.");
  let n = 0;
  for (const a of assignments) {
    const { error } = await c.supabase.from("shifts").update({ employee_id: a.employeeId, is_published: false }).eq("id", a.shiftId).is("employee_id", null);
    if (!error) n++;
  }
  refresh();
  return { ok: true, count: n, message: `${n} ledige vakter er fylt som utkast.` };
}

// Til avgjørelse ---------------------------------------------------------------------

/** Godkjenn eller avslå en søknad (fri, vaktbytte, retting av timer). */
export async function decideRequest(id: string, approve: boolean): Promise<Result> {
  const c = await ctx();
  if (!c) return fail("Ingen tilgang.");
  const { data: auth } = await c.supabase.auth.getClaims();
  const me = auth?.claims.sub;
  const { data: r } = await c.supabase.from("requests").select("*").eq("id", id).eq("status", "pending").single();
  if (!r) return fail("Saken er allerede behandlet.");
  const payload = (r.payload ?? {}) as Record<string, unknown>;

  if (approve) {
    if (r.kind === "time_off") {
      await c.supabase.from("absences").update({ status: "approved" }).eq("employee_id", r.employee_id).eq("starts_on", r.starts_on!).eq("ends_on", r.ends_on!).eq("status", "pending");
    } else if (r.kind === "shift_swap" && r.shift_id) {
      if (r.target_employee_id && payload.accepted_by_target !== true) return fail("Kollegaen har ikke svart ja ennå.");
      const { error } = await c.supabase.from("shifts").update({ employee_id: r.target_employee_id ?? null }).eq("id", r.shift_id);
      if (error) return fail("Kunne ikke flytte vakten.");
    } else if (r.kind === "timesheet_fix" && r.punch_id && typeof payload.punched_out_at === "string") {
      await c.supabase.from("punches").update({ punched_out_at: payload.punched_out_at }).eq("id", r.punch_id);
      await c.supabase.from("deviations").update({ is_resolved: true, resolved_by: me, resolved_at: new Date().toISOString() }).eq("punch_id", r.punch_id);
    }
  } else if (r.kind === "time_off") {
    await c.supabase.from("absences").update({ status: "rejected" }).eq("employee_id", r.employee_id).eq("starts_on", r.starts_on!).eq("ends_on", r.ends_on!).eq("status", "pending");
  }

  const { error } = await c.supabase.from("requests").update({ status: approve ? "approved" : "rejected", decided_by: me, decided_at: new Date().toISOString() }).eq("id", id);
  if (error) return fail("Kunne ikke lagre avgjørelsen.");
  const who = [r.employee_id, ...(r.target_employee_id ? [r.target_employee_id] : [])];
  const what = { time_off: "Søknaden om fri", shift_swap: "Vaktbyttet", timesheet_fix: "Rettingen av timelista", contract: "Avtalen" }[r.kind as string] ?? "Saken";
  await notifyEmployees(who, { title: approve ? "Godkjent" : "Avslått", body: `${what} er ${approve ? "godkjent" : "avslått"}.`, url: "/min" });
  refresh();
  revalidatePath("/min", "layout");
  return { ok: true, message: approve ? "Godkjent." : "Avslått." };
}

/** Lås en lønnsperiode (etter at timene er godkjent). */
export async function lockPayPeriod(id: string): Promise<Result> {
  const c = await ctx();
  if (!c) return fail("Ingen tilgang.");
  const { data: auth } = await c.supabase.auth.getClaims();
  const { error } = await c.supabase.from("pay_periods").update({ status: "locked", locked_by: auth?.claims.sub, locked_at: new Date().toISOString() }).eq("id", id);
  if (error) return fail("Kunne ikke låse perioden.");
  refresh();
  return { ok: true, message: "Lønnsperioden er låst." };
}
