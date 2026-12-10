"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/locations";
import { buildPayroll, toCsv } from "@/lib/payroll";
import { minutes } from "@/lib/time";
import { isManagerRole } from "@/lib/roles";

type Result = { ok: boolean; message?: string };

async function ctx() {
  const { current, userId } = await getAccess();
  if (!current || !isManagerRole(current.role)) return null;
  return { loc: current.id, userId: userId!, supabase: await createClient() };
}
const refresh = () => revalidatePath("/vaktplan", "layout");

export async function approveEntries(ids: string[]): Promise<Result> {
  const c = await ctx();
  if (!c) return { ok: false, message: "Ingen tilgang." };
  const { data, error } = await c.supabase
    .from("timesheet_entries")
    .update({ status: "approved", approved_by: c.userId, approved_at: new Date().toISOString() })
    .in("id", ids)
    .eq("status", "pending")
    .not("punched_out", "is", null)
    .filter("flags", "eq", "{}")
    .select("id");
  if (error) return { ok: false, message: "Kunne ikke godkjenne." };
  refresh();
  const skipped = ids.length - (data?.length ?? 0);
  return { ok: true, message: `${data?.length ?? 0} godkjent${skipped ? ` · ${skipped} hoppet over (må avklares først eller er allerede godkjent)` : ""}.` };
}

/** Leder tar stilling til en merket rad: godkjenn faktisk tid, bruk vakttid, eller bekreft foreslått utstempling. */
export async function resolveEntry(id: string, action: "faktisk" | "vakttid" | "bekreft"): Promise<Result> {
  const c = await ctx();
  if (!c) return { ok: false, message: "Ingen tilgang." };
  const { error } = await c.supabase.rpc("resolve_timesheet_entry", { p_id: id, p_action: action });
  if (error) return { ok: false, message: error.message.includes("mangler tid") ? "Raden mangler tid. Trykk på raden og legg inn tiden." : "Kunne ikke lagre." };
  refresh();
  return { ok: true, message: action === "faktisk" ? "Ekstra tid er godkjent. Raden kan nå godkjennes." : action === "bekreft" ? "Utstemplingen er bekreftet." : "Vakttiden brukes." };
}

export async function updateEntry(id: string, input: { punched_in: string; punched_out: string; unpaid_break_minutes: number; note: string }): Promise<Result> {
  const c = await ctx();
  if (!c) return { ok: false, message: "Ingen tilgang." };
  const gross = minutes(input.punched_in, input.punched_out);
  if (gross <= 0 || gross > 16 * 60) return { ok: false, message: "Ugyldig tidsrom." };
  if (input.unpaid_break_minutes < 0 || input.unpaid_break_minutes >= gross) return { ok: false, message: "Ugyldig pause." };
  const { error } = await c.supabase
    .from("timesheet_entries")
    .update({
      punched_in: input.punched_in,
      punched_out: input.punched_out,
      unpaid_break_minutes: input.unpaid_break_minutes,
      paid_minutes: gross - input.unpaid_break_minutes,
      note: input.note || "Rettet av leder",
      status: "pending",
      flags: [],
      reviewed_by: c.userId,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", id)
    .neq("status", "transferred");
  if (error) return { ok: false, message: "Kunne ikke lagre." };
  // Faktiske stempletider beholdes uendret; bare timelisten rettes. Løs eventuelle åpne avvik på samme stempling.
  const { data: e } = await c.supabase.from("timesheet_entries").select("punch_id").eq("id", id).single();
  if (e?.punch_id) {
    await c.supabase.from("deviations").update({ is_resolved: true, resolved_by: c.userId, resolved_at: new Date().toISOString() }).eq("punch_id", e.punch_id).eq("is_resolved", false);
  }
  refresh();
  return { ok: true, message: "Timelisten er rettet. Husk å godkjenne den." };
}

/** Lønnseksport som CSV. Stopper hvis noe mangler. Kan merke timene som overført så de ikke eksporteres to ganger. */
export async function exportPayrollCsv(from: string, to: string, departmentId: string | null, markTransferred: boolean): Promise<Result & { csv?: string; filename?: string; problems?: string[] }> {
  const c = await ctx();
  if (!c) return { ok: false, message: "Ingen tilgang." };
  const p = await buildPayroll(c.loc, from, to, departmentId);
  if (p.problems.length) return { ok: false, message: "Rett dette før eksport:", problems: p.problems };
  if (!p.lines.length) return { ok: false, message: "Ingen godkjente timer å eksportere i perioden." };
  const total = p.lines.reduce((n, l) => n + (l.code ? l.minutes : 0), 0);
  const { data: exp, error } = await c.supabase
    .from("payroll_exports")
    .insert({ location_id: c.loc, period_from: from, period_to: to, kind: "csv", status: "done", line_count: p.lines.length, total_minutes: total })
    .select("id")
    .single();
  if (error) return { ok: false, message: "Kunne ikke logge eksporten." };
  if (markTransferred) {
    await c.supabase.from("timesheet_entries").update({ status: "transferred", export_id: exp.id }).in("id", p.entryIds).eq("status", "approved").is("export_id", null);
    if (p.extraIds.length) await c.supabase.from("pay_extras").update({ status: "overfort", export_id: exp.id }).in("id", p.extraIds).eq("status", "godkjent").is("export_id", null);
  }
  refresh();
  return { ok: true, csv: toCsv(p, from, to), filename: `lonn-${from}-${to}.csv`, message: `${p.lines.length} lønnslinjer er eksportert.` };
}

const TT_BASE = () => process.env.TRIPLETEX_BASE_URL ?? "https://api-test.tripletex.tech/v2";

/**
 * Sender godkjente timer til Tripletex som timeføringer (/timesheet/entry/list).
 * Tokens ligger bare i miljøvariabler på serveren. Hver føring merkes «overført» etter vellykket sending.
 */
export async function sendToTripletex(from: string, to: string, departmentId: string | null): Promise<Result & { problems?: string[] }> {
  const c = await ctx();
  if (!c) return { ok: false, message: "Ingen tilgang." };
  const consumer = process.env.TRIPLETEX_CONSUMER_TOKEN;
  const employee = process.env.TRIPLETEX_EMPLOYEE_TOKEN;
  if (!consumer || !employee) return { ok: false, message: "Tripletex er ikke tilkoblet. Legg inn TRIPLETEX_CONSUMER_TOKEN og TRIPLETEX_EMPLOYEE_TOKEN på serveren." };

  const p = await buildPayroll(c.loc, from, to, departmentId);
  const missingActivity = [...new Set(p.lines.filter((l) => !l.activityId).map((l) => l.wageType))];
  const problems = [...p.problems, ...missingActivity.map((w) => `Lønnsarten «${w}» mangler Tripletex-aktivitet`)];
  if (problems.length) return { ok: false, message: "Rett dette før sending:", problems };
  if (!p.lines.length) return { ok: false, message: "Ingen godkjente timer å sende i perioden." };

  // Lås: opprett eksportlogg med status «sending» før vi kaller Tripletex
  const { data: exp } = await c.supabase
    .from("payroll_exports")
    .insert({ location_id: c.loc, period_from: from, period_to: to, kind: "tripletex", status: "sending", line_count: p.lines.length })
    .select("id")
    .single();
  const fail = async (msg: string, response?: unknown) => {
    await c.supabase.from("payroll_exports").update({ status: "failed", error: msg, response: (response ?? null) as never }).eq("id", exp!.id);
    return { ok: false, message: msg };
  };

  try {
    const exp1 = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const sess = await fetch(`${TT_BASE()}/token/session/:create?consumerToken=${encodeURIComponent(consumer)}&employeeToken=${encodeURIComponent(employee)}&expirationDate=${exp1}`, { method: "PUT" });
    if (!sess.ok) return fail(`Tripletex avviste innloggingen (${sess.status}).`);
    const token = (await sess.json()).value.token as string;
    const auth = { Authorization: `Basic ${Buffer.from(`0:${token}`).toString("base64")}`, "Content-Type": "application/json" };

    // Tripletex-id for hvert ansattnummer
    const ids = new Map<string, number>();
    for (const no of [...new Set(p.lines.map((l) => l.tripletexNo))]) {
      const r = await fetch(`${TT_BASE()}/employee?employeeNumber=${encodeURIComponent(no)}&fields=id`, { headers: auth });
      const id = r.ok ? (await r.json()).values?.[0]?.id : undefined;
      if (!id) return fail(`Fant ikke ansattnummer ${no} i Tripletex.`);
      ids.set(no, id);
    }

    const body = p.lines.map((l) => ({
      employee: { id: ids.get(l.tripletexNo) },
      activity: { id: Number(l.activityId) },
      date: l.date,
      hours: Math.round((l.minutes / 60) * 100) / 100,
      comment: `Palett · ${l.wageType}${l.department ? ` · ${l.department}` : ""}`,
    }));
    const res = await fetch(`${TT_BASE()}/timesheet/entry/list`, { method: "POST", headers: auth, body: JSON.stringify(body) });
    const json = await res.json().catch(() => null);
    if (!res.ok) return fail(`Tripletex avviste timeføringene (${res.status}).`, json);

    await c.supabase.from("timesheet_entries").update({ status: "transferred", export_id: exp!.id }).in("id", p.entryIds).eq("status", "approved").is("export_id", null);
    await c.supabase
      .from("payroll_exports")
      .update({ status: "done", total_minutes: p.lines.reduce((n, l) => n + l.minutes, 0), response: { count: body.length } })
      .eq("id", exp!.id);
    refresh();
    return { ok: true, message: `${body.length} timeføringer er sendt til Tripletex.` };
  } catch {
    return fail("Fikk ikke kontakt med Tripletex.");
  }
}

/** Godkjenn, avvis eller angre forslag om fri med lønn, sykepenger og sykt barn. */
export async function decideExtras(ids: string[], status: "godkjent" | "avvist" | "forslag"): Promise<Result> {
  const c = await ctx();
  if (!c) return { ok: false, message: "Ingen tilgang." };
  if (!ids.length || ids.length > 500 || !["godkjent", "avvist", "forslag"].includes(status)) return { ok: false, message: "Ugyldig." };
  const { data: auth } = await c.supabase.auth.getClaims();
  const { error, count } = await c.supabase
    .from("pay_extras")
    .update({ status, decided_by: status === "forslag" ? null : (auth?.claims.sub as string | undefined) ?? null, decided_at: status === "forslag" ? null : new Date().toISOString() }, { count: "exact" })
    .in("id", ids)
    .neq("status", "overfort");
  if (error) return { ok: false, message: "Kunne ikke lagre." };
  refresh();
  return { ok: true, message: status === "godkjent" ? `${count ?? ids.length} godkjent.` : status === "avvist" ? "Avvist." : "Angret." };
}
