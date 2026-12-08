"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/locations";
import { osloDateString } from "@/lib/format";
import { osloIso } from "@/lib/time";
import { notifyEmployees } from "@/lib/push";
import { checkFence, formatDistance, type GeoInput } from "@/lib/geo";

type Result = { ok: boolean; message?: string };
const fail = (message: string): Result => ({ ok: false, message });

/** Innlogget brukers medarbeiderprofil på valgt sted. */
async function me() {
  const { current, userId } = await getAccess();
  if (!current || !userId) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("employees").select("id, first_name, location_id").eq("location_id", current.id).eq("user_id", userId).eq("is_active", true).maybeSingle();
  return data ? { emp: data, supabase, loc: current.id } : null;
}
const refresh = () => {
  revalidatePath("/min", "layout");
  revalidatePath("/vaktplan", "layout");
};

/** Én knapp: stempler inn hvis du er ute, ut hvis du er inne. Knyttes til dagens vakt hvis den finnes. */
/** Stemple inn/ut. Med posisjon sjekkes avstand til butikken (stemplingen lagres uansett, men merkes). */
export async function togglePunch(position?: GeoInput | null): Promise<Result & { state?: "in" | "out" }> {
  const m = await me();
  if (!m) return fail("Du er ikke registrert som medarbeider her.");
  const now = new Date();
  const { data: st } = await m.supabase
    .from("settings")
    .select("punch_geofence_enabled, punch_lat, punch_lng, punch_radius_m")
    .eq("location_id", m.loc)
    .maybeSingle();
  const geo = checkFence(
    {
      enabled: !!st?.punch_geofence_enabled,
      lat: st?.punch_lat == null ? null : Number(st.punch_lat),
      lng: st?.punch_lng == null ? null : Number(st.punch_lng),
      radius: st?.punch_radius_m ?? 150,
    },
    position,
  );
  const note = !geo ? "" : geo.geo === "ok" ? "" : geo.geo === "utenfor" ? ` Merk: du var ${formatDistance(geo.distance)} fra butikken, så lederen ser at stemplingen er utenfor området.` : " Merk: posisjonen kunne ikke hentes, så lederen ser stemplingen som «uten posisjon».";

  // Bare dagens åpne stempling teller; glemte stemplinger fra tidligere dager lukkes automatisk etter midnatt
  const { data: open } = await m.supabase
    .from("punches")
    .select("id, punched_in_at")
    .eq("employee_id", m.emp.id)
    .is("punched_out_at", null)
    .eq("missing_out", false)
    .gte("punched_in_at", osloIso(osloDateString(now), "00:00"))
    .order("punched_in_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (open) {
    const { error } = await m.supabase
      .from("punches")
      .update({ punched_out_at: now.toISOString(), ...(geo ? { out_geo: geo.geo, out_distance_m: geo.distance, out_accuracy_m: geo.accuracy } : {}) })
      .eq("id", open.id);
    if (error) return fail("Kunne ikke stemple ut.");
    refresh();
    return { ok: true, state: "out", message: `Du er stemplet ut. Takk for i dag!${note}` };
  }
  // Nærmeste publiserte vakt i dag
  const today = osloDateString(now);
  const { data: shifts } = await m.supabase
    .from("shifts")
    .select("id, starts_at, ends_at")
    .eq("employee_id", m.emp.id)
    .gte("starts_at", osloIso(today, "00:00"))
    .lt("starts_at", osloIso(today, "23:59"))
    .order("starts_at");
  const shift = (shifts ?? []).sort((a, b) => Math.abs(Date.parse(a.starts_at) - now.getTime()) - Math.abs(Date.parse(b.starts_at) - now.getTime()))[0];
  const { error } = await m.supabase.from("punches").insert({
    location_id: m.loc,
    employee_id: m.emp.id,
    shift_id: shift?.id ?? null,
    punched_in_at: now.toISOString(),
    status: "pending",
    ...(geo ? { in_geo: geo.geo, in_distance_m: geo.distance, in_accuracy_m: geo.accuracy } : {}),
  });
  if (error) return fail("Kunne ikke stemple inn.");
  refresh();
  return { ok: true, state: "in", message: (shift ? "Du er stemplet inn på dagens vakt." : "Du er stemplet inn (uten planlagt vakt).") + note };
}

export async function addAvailability(input: { date: string; allDay: boolean; from: string; to: string; reason: string }): Promise<Result> {
  const m = await me();
  if (!m) return fail("Du er ikke registrert som medarbeider her.");
  if (input.date < osloDateString()) return fail("Velg en dato fram i tid.");
  const starts_at = osloIso(input.date, input.allDay ? "00:00" : input.from);
  const [y, mo, d] = input.date.split("-").map(Number);
  const next = new Date(Date.UTC(y, mo - 1, d + 1)).toISOString().slice(0, 10);
  const ends_at = input.allDay ? osloIso(next, "00:00") : osloIso(input.date, input.to);
  if (ends_at <= starts_at) return fail("Til må være etter fra.");
  const { error } = await m.supabase.from("availability").insert({ location_id: m.loc, employee_id: m.emp.id, starts_at, ends_at, reason: input.reason.trim() || null });
  if (error) return fail("Kunne ikke lagre.");
  refresh();
  return { ok: true, message: "Lagret. Lederen din ser at du er utilgjengelig." };
}

export async function removeAvailability(id: string): Promise<Result> {
  const m = await me();
  if (!m) return fail("Ingen tilgang.");
  const { error } = await m.supabase.from("availability").delete().eq("id", id).eq("employee_id", m.emp.id);
  if (error) return fail("Kunne ikke slette.");
  refresh();
  return { ok: true, message: "Fjernet." };
}

/** Søknad om ferie/fri: blir et fravær med status «venter» og en sak i «Til avgjørelse». */
export async function requestAbsence(input: { kind: "vacation" | "leave" | "other"; from: string; to: string; note: string }): Promise<Result> {
  const m = await me();
  if (!m) return fail("Du er ikke registrert som medarbeider her.");
  if (input.to < input.from) return fail("Til-dato må være etter fra-dato.");
  const days = Math.round((Date.parse(input.to) - Date.parse(input.from)) / 86400000) + 1;
  const { error } = await m.supabase.from("absences").insert({ location_id: m.loc, employee_id: m.emp.id, kind: input.kind, starts_on: input.from, ends_on: input.to, days, note: input.note.trim() || null, status: "pending" });
  if (error) return fail("Kunne ikke sende søknaden.");
  await m.supabase.from("requests").insert({ location_id: m.loc, employee_id: m.emp.id, kind: "time_off", starts_on: input.from, ends_on: input.to, message: input.note.trim() || null, status: "pending", payload: { absence_kind: input.kind, days } });
  refresh();
  return { ok: true, message: "Søknaden er sendt til lederen din." };
}

/** Be en kollega ta over vakten (eller gi den bort som ledig). Lederen godkjenner til slutt. */
export async function requestSwap(shiftId: string, targetEmployeeId: string | null, message: string): Promise<Result> {
  const m = await me();
  if (!m) return fail("Du er ikke registrert som medarbeider her.");
  const { data: shift } = await m.supabase.from("shifts").select("id, employee_id, starts_at").eq("id", shiftId).single();
  if (!shift || shift.employee_id !== m.emp.id) return fail("Du kan bare bytte bort egne vakter.");
  if (shift.starts_at < new Date().toISOString()) return fail("Vakten har allerede startet.");
  const { error } = await m.supabase.from("requests").insert({
    location_id: m.loc,
    employee_id: m.emp.id,
    kind: "shift_swap",
    shift_id: shiftId,
    target_employee_id: targetEmployeeId,
    message: message.trim() || null,
    status: "pending",
    payload: { accepted_by_target: targetEmployeeId ? false : null },
  });
  if (error) return fail("Kunne ikke sende forespørselen.");
  if (targetEmployeeId) await notifyEmployees([targetEmployeeId], { title: "Forespørsel om vaktbytte", body: `${m.emp.first_name} spør om du kan ta en vakt.`, url: "/min" });
  refresh();
  return { ok: true, message: targetEmployeeId ? "Forespørselen er sendt til kollegaen din." : "Vakten er meldt som ledig. Lederen din følger opp." };
}

/** Kollegaen svarer på vaktbytte. Ved ja går saken videre til leder. */
export async function answerSwap(requestId: string, accept: boolean): Promise<Result> {
  const m = await me();
  if (!m) return fail("Ingen tilgang.");
  const { data: r } = await m.supabase.from("requests").select("id, payload").eq("id", requestId).eq("target_employee_id", m.emp.id).single();
  if (!r) return fail("Fant ikke forespørselen.");
  const payload = { ...(r.payload as object), accepted_by_target: accept };
  const { error } = await m.supabase.from("requests").update(accept ? { payload } : { payload, status: "rejected" }).eq("id", requestId);
  if (error) return fail("Kunne ikke lagre svaret.");
  refresh();
  return { ok: true, message: accept ? "Takk! Lederen din godkjenner byttet." : "Du har takket nei." };
}

export async function savePushSubscription(sub: { endpoint: string; p256dh: string; auth: string } | null, endpoint?: string): Promise<Result> {
  const supabase = await createClient();
  if (!sub) {
    if (endpoint) await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
    return { ok: true, message: "Varsler er slått av." };
  }
  const { error } = await supabase.from("push_subscriptions").upsert(sub, { onConflict: "endpoint" });
  return error ? fail("Kunne ikke slå på varsler.") : { ok: true, message: "Varsler er slått på." };
}

/** Ansatt bekrefter at nyheten er lest. */
export async function markNewsRead(newsId: string): Promise<Result> {
  const { current, userId } = await getAccess();
  if (!current || !userId) return fail("Du er ikke logget inn.");
  const supabase = await createClient();
  const { error } = await supabase.from("news_reads").upsert({ news_id: newsId, location_id: current.id, user_id: userId }, { onConflict: "news_id,user_id", ignoreDuplicates: true });
  if (error) return fail("Kunne ikke lagre.");
  revalidatePath("/min", "layout");
  revalidatePath("/vaktplan/nyheter");
  return { ok: true, message: "Takk!" };
}
