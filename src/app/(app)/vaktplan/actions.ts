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
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return { loc: current.id, role: current.role, userId: (data?.claims.sub as string | undefined) ?? null, supabase };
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

type Cols = {
  employee_id: string | null;
  staff_role_id: string | null;
  department_id: string | null;
  starts_at: string;
  ends_at: string;
  break_minutes: number;
  note: string | null;
};
type Patch = Partial<Cols> | "delete";
type Ctx = NonNullable<Awaited<ReturnType<typeof ctx>>>;

const sameTime = (a: string, b: string) => Date.parse(a) === Date.parse(b);
const sameAs = (a: Cols, b: Cols) =>
  a.employee_id === b.employee_id &&
  a.staff_role_id === b.staff_role_id &&
  a.department_id === b.department_id &&
  sameTime(a.starts_at, b.starts_at) &&
  sameTime(a.ends_at, b.ends_at) &&
  a.break_minutes === b.break_minutes &&
  (a.note ?? null) === (b.note ?? null);

/**
 * Endrer vakter. Utkast endres direkte. Publiserte vakter endres i shift_drafts, så de ansatte
 * ser den publiserte vakten til endringen publiseres. Blir en endring lik det publiserte, fjernes den.
 */
async function editShifts(c: Ctx, ids: string[], patch: (base: Cols) => Patch): Promise<{ n: number; error: boolean }> {
  if (!ids.length) return { n: 0, error: false };
  const [{ data: rows }, { data: drafts }] = await Promise.all([
    c.supabase.from("shifts").select("id, location_id, employee_id, staff_role_id, department_id, starts_at, ends_at, break_minutes, note, is_published").in("id", ids),
    c.supabase.from("shift_drafts").select("shift_id, employee_id, staff_role_id, department_id, starts_at, ends_at, break_minutes, note, is_deleted").in("shift_id", ids),
  ]);
  let n = 0;
  let error = false;
  for (const row of rows ?? []) {
    const d = (drafts ?? []).find((x) => x.shift_id === row.id);
    const live: Cols = { employee_id: row.employee_id, staff_role_id: row.staff_role_id, department_id: row.department_id, starts_at: row.starts_at, ends_at: row.ends_at, break_minutes: row.break_minutes, note: row.note };
    const base: Cols = d ? { employee_id: d.employee_id, staff_role_id: d.staff_role_id, department_id: d.department_id, starts_at: d.starts_at, ends_at: d.ends_at, break_minutes: d.break_minutes, note: d.note } : live;
    const p = patch(base);
    if (p !== "delete" && Object.keys(p).length === 0) continue;
    let res;
    if (!row.is_published) {
      res = p === "delete" ? await c.supabase.from("shifts").delete().eq("id", row.id) : await c.supabase.from("shifts").update(p).eq("id", row.id);
    } else {
      const next: Cols = p === "delete" ? base : { ...base, ...p };
      if (p !== "delete" && sameAs(next, live)) {
        res = await c.supabase.from("shift_drafts").delete().eq("shift_id", row.id);
      } else {
        if (!next.department_id) { error = true; continue; }
        res = await c.supabase.from("shift_drafts").upsert({ shift_id: row.id, location_id: row.location_id, ...next, department_id: next.department_id, is_deleted: p === "delete", changed_by: c.userId });
      }
    }
    if (res.error) error = true;
    else n++;
  }
  return { n, error };
}

export async function saveShift(input: ShiftInput): Promise<Result> {
  const c = await ctx();
  if (!c) return fail("Ingen tilgang.");
  if (!input.department_id) return fail("Velg avdeling.");
  if (!TIME.test(input.start) || !TIME.test(input.end) || input.start === input.end) return fail("Ugyldig tidsrom.");
  if (!Number.isInteger(input.break_minutes) || input.break_minutes < 0 || input.break_minutes > 240) return fail("Ugyldig pause.");
  const range = shiftRange(input.date, input.start, input.end);
  const cols: Cols = {
    employee_id: input.employee_id,
    staff_role_id: input.staff_role_id,
    department_id: input.department_id,
    ...range,
    break_minutes: input.break_minutes,
    note: input.note?.trim() || null,
  };
  if (input.id) {
    const r = await editShifts(c, [input.id], () => cols);
    if (r.error || !r.n) return fail("Kunne ikke lagre vakten. Du kan bare planlegge i avdelinger du leder.");
    refresh();
    return { ok: true, message: "Endringen er lagret. De ansatte ser den når du publiserer." };
  }
  const { error } = await c.supabase.from("shifts").insert({ location_id: c.loc, ...cols, is_published: false });
  if (error) return fail(error.code === "42501" ? "Du kan bare planlegge i avdelinger du leder." : "Kunne ikke lagre vakten.");
  refresh();
  return { ok: true, message: "Vakten er lagt til som utkast." };
}

export async function deleteShift(id: string): Promise<Result> {
  const c = await ctx();
  if (!c) return fail("Ingen tilgang.");
  const r = await editShifts(c, [id], () => "delete");
  if (r.error || !r.n) return fail("Kunne ikke slette vakten.");
  refresh();
  return { ok: true, message: "Vakten er slettet. Publiser for å gi beskjed til den ansatte." };
}

/** Angre en upublisert endring i en publisert vakt. */
export async function discardChange(id: string): Promise<Result> {
  const c = await ctx();
  if (!c) return fail("Ingen tilgang.");
  const { error } = await c.supabase.from("shift_drafts").delete().eq("shift_id", id);
  if (error) return fail("Kunne ikke angre endringen.");
  refresh();
  return { ok: true, message: "Endringen er angret." };
}

/** Dra-og-slipp: flytt (eller kopier) vakten til en annen dag og/eller ansatt, med samme klokkeslett. */
export async function moveShift(id: string, date: string, employeeId: string | null | undefined, copy = false): Promise<Result> {
  const c = await ctx();
  if (!c) return fail("Ingen tilgang.");
  const at = (base: Cols) => ({
    ...shiftRange(date, osloTime(base.starts_at), osloTime(base.ends_at)),
    employee_id: employeeId === undefined ? base.employee_id : employeeId,
  });
  if (copy) {
    let src: Cols | null = null;
    // Les gjeldende verdier (inkludert upublisert endring) uten å endre noe
    await editShifts(c, [id], (base) => {
      src = base;
      return {};
    });
    if (!src) return fail("Fant ikke vakten.");
    const s: Cols = src;
    const { error } = await c.supabase.from("shifts").insert({ location_id: c.loc, ...s, ...at(s), is_published: false });
    if (error) return fail("Kunne ikke kopiere vakten.");
    refresh();
    return { ok: true, message: "Vakten er kopiert." };
  }
  const r = await editShifts(c, [id], at);
  if (r.error || !r.n) return fail("Kunne ikke flytte vakten.");
  refresh();
  return { ok: true, message: "Vakten er flyttet." };
}

export type BulkAction =
  | { kind: "time"; start: string; end: string; break_minutes: number }
  | { kind: "role"; staff_role_id: string | null }
  | { kind: "open" }
  | { kind: "delete" };

/** Masseendring av valgte vakter. */
export async function bulkShifts(ids: string[], action: BulkAction): Promise<Result> {
  const c = await ctx();
  if (!c) return fail("Ingen tilgang.");
  if (!ids.length) return fail("Ingen vakter er valgt.");
  if (ids.length > 200) return fail("Velg færre vakter (maks 200).");
  if (action.kind === "time") {
    if (!TIME.test(action.start) || !TIME.test(action.end) || action.start === action.end) return fail("Ugyldig tidsrom.");
    if (!Number.isInteger(action.break_minutes) || action.break_minutes < 0 || action.break_minutes > 240) return fail("Ugyldig pause.");
  }
  const r = await editShifts(c, ids, (base): Patch => {
    switch (action.kind) {
      case "time":
        return { ...shiftRange(osloDate(base.starts_at), action.start, action.end), break_minutes: action.break_minutes };
      case "role":
        return { staff_role_id: action.staff_role_id };
      case "open":
        return { employee_id: null };
      case "delete":
        return "delete";
    }
  });
  refresh();
  const what = { time: "endret", role: "endret", open: "gjort ledige", delete: "slettet" }[action.kind];
  if (r.error && !r.n) return fail("Kunne ikke endre vaktene.");
  return {
    ok: true,
    count: r.n,
    message: `${r.n} ${r.n === 1 ? "vakt" : "vakter"} er ${what}${r.error ? ". Noen kunne ikke endres (bare avdelinger du leder)" : ""}.`,
  };
}

const DAY = ["søn.", "man.", "tir.", "ons.", "tor.", "fre.", "lør."];
const when = (iso: string) => {
  const d = osloDate(iso);
  const [, m, dd] = d.split("-").map(Number);
  return `${DAY[new Date(`${d}T12:00:00Z`).getUTCDay()]} ${dd}.${m}.`;
};
const span = (a: string, b: string) => `${osloTime(a)}–${osloTime(b)}`;

/** Publiserer nye vakter og endringer i uka (eventuelt bare én avdeling). Bare de som berøres får varsel, med hva som er endret. */
export async function publishWeek(monday: string, departmentId: string | null): Promise<Result> {
  const c = await ctx();
  if (!c) return fail("Ingen tilgang.");
  const { data, error } = await c.supabase.rpc("publish_shifts", {
    p_location: c.loc,
    p_from: toUtc(monday),
    p_to: toUtc(addDays(monday, 7)),
    ...(departmentId ? { p_department: departmentId } : {}),
  });
  if (error) return fail("Kunne ikke publisere.");
  const rows = (data ?? []).slice().sort((a, b) => (a.new_start ?? a.old_start).localeCompare(b.new_start ?? b.old_start));
  const byEmp = new Map<string, string[]>();
  for (const r of rows) {
    const line =
      r.kind === "ny"
        ? `Ny vakt ${when(r.new_start)} ${span(r.new_start, r.new_end)}`
        : r.kind === "fjernet"
          ? `Vakt fjernet: ${when(r.old_start)} ${span(r.old_start, r.old_end)}`
          : `Endret ${when(r.old_start)} ${span(r.old_start, r.old_end)} → ${when(r.new_start) === when(r.old_start) ? "" : `${when(r.new_start)} `}${span(r.new_start, r.new_end)}`;
    byEmp.set(r.employee_id, [...(byEmp.get(r.employee_id) ?? []), line]);
  }
  for (const [emp, lines] of byEmp) {
    const onlyNew = lines.every((l) => l.startsWith("Ny vakt"));
    const body = lines.length <= 3 ? lines.join("\n") : `${lines.slice(0, 2).join("\n")}\nog ${lines.length - 2} til`;
    await notifyEmployees([emp], {
      title: onlyNew ? `Vaktplan uke ${weekNo(monday)}` : `Endring i vaktplanen uke ${weekNo(monday)}`,
      body,
      url: "/min",
    });
  }
  refresh();
  revalidatePath("/min", "layout");
  return { ok: true, count: rows.length, message: `Publisert. ${byEmp.size} ${byEmp.size === 1 ? "ansatt har" : "ansatte har"} fått beskjed.` };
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
    const r = await editShifts(c, [a.shiftId], (base) => (base.employee_id ? {} : { employee_id: a.employeeId }));
    if (r.n) n++;
  }
  refresh();
  return { ok: true, count: n, message: `${n} ledige vakter er fylt. Publiser for å gi beskjed.` };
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
      // En upublisert endring i samme vakt skal ikke overstyre byttet
      await c.supabase.from("shift_drafts").update({ employee_id: r.target_employee_id ?? null }).eq("shift_id", r.shift_id);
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
