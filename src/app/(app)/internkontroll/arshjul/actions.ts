"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/locations";
import { osloDateString } from "@/lib/format";
import type { Database } from "@/lib/supabase/database.types";
import type { IkCategory } from "@/lib/ik";
import { isManagerRole } from "@/lib/roles";

type Freq = Database["public"]["Enums"]["ik_frequency"];
type OccStatus = Database["public"]["Enums"]["ik_occurrence_status"];
type Result = { ok: boolean; message: string };
const fail = (message: string): Result => ({ ok: false, message });
const FREQS: Freq[] = ["daglig", "ukentlig", "manedlig", "kvartalsvis", "halvarlig", "arlig"];
const isDate = (s: string | null | undefined) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);

async function ctx() {
  const { current, userId } = await getAccess();
  if (!current || !userId) return null;
  return { loc: current.id, userId, isManager: isManagerRole(current.role), supabase: await createClient() };
}
const refresh = () => {
  revalidatePath("/internkontroll", "layout");
  revalidatePath("/");
};

export type ActivityInput = {
  id?: string;
  title: string;
  description: string;
  category: IkCategory;
  frequency: Freq;
  interval_count: number;
  start_date: string;
  end_date: string | null;
  responsible_id: string | null;
  remind_days_before: number;
  is_active: boolean;
};

export async function saveActivity(input: ActivityInput): Promise<Result> {
  const c = await ctx();
  if (!c?.isManager) return fail("Bare ledere kan endre årshjulet.");
  const title = input.title.trim().slice(0, 200);
  if (!title) return fail("Gi aktiviteten et navn.");
  if (!FREQS.includes(input.frequency)) return fail("Velg hvor ofte.");
  if (!isDate(input.start_date)) return fail("Velg første dato.");
  if (input.end_date && (!isDate(input.end_date) || input.end_date < input.start_date)) return fail("Sluttdato må være etter første dato.");
  const n = Math.round(input.interval_count);
  if (n < 1 || n > 12) return fail("Hver 1.–12. gang.");
  const row = {
    title,
    description: input.description.trim().slice(0, 2000) || null,
    category: input.category,
    frequency: input.frequency,
    interval_count: n,
    start_date: input.start_date,
    end_date: input.end_date || null,
    responsible_id: input.responsible_id || null,
    remind_days_before: Math.max(0, Math.min(90, Math.round(input.remind_days_before))),
    is_active: input.is_active,
  };
  if (input.id) {
    const { error } = await c.supabase.from("ik_activities").update(row).eq("id", input.id).eq("location_id", c.loc);
    if (error) return fail("Kunne ikke lagre aktiviteten.");
    // Fremtidige planlagte forekomster lages på nytt etter ny plan
    await c.supabase
      .from("ik_activity_occurrences")
      .update({ deleted_at: new Date().toISOString() })
      .eq("activity_id", input.id)
      .eq("status", "planlagt")
      .gte("due_date", osloDateString())
      .is("deleted_at", null);
  } else {
    const { error } = await c.supabase.from("ik_activities").insert({ ...row, location_id: c.loc, created_by: c.userId });
    if (error) return fail("Kunne ikke lagre aktiviteten.");
  }
  refresh();
  return { ok: true, message: input.id ? "Aktiviteten er lagret." : "Aktiviteten er lagt til i årshjulet." };
}

export async function archiveActivity(id: string): Promise<Result> {
  const c = await ctx();
  if (!c?.isManager) return fail("Bare ledere kan fjerne aktiviteter.");
  const now = new Date().toISOString();
  const { error } = await c.supabase.from("ik_activities").update({ deleted_at: now, is_active: false }).eq("id", id).eq("location_id", c.loc);
  if (error) return fail("Kunne ikke fjerne aktiviteten.");
  await c.supabase.from("ik_activity_occurrences").update({ deleted_at: now }).eq("activity_id", id).eq("status", "planlagt").gte("due_date", osloDateString()).is("deleted_at", null);
  refresh();
  return { ok: true, message: "Aktiviteten er fjernet. Utførte forekomster beholdes." };
}

export async function setOccurrence(id: string, status: OccStatus, comment: string): Promise<Result> {
  const c = await ctx();
  if (!c) return fail("Du er ikke logget inn.");
  if (!["planlagt", "utfort", "hoppet_over"].includes(status)) return fail("Ugyldig status.");
  const note = comment.trim().slice(0, 2000) || null;
  if (status === "hoppet_over" && !note) return fail("Skriv hvorfor aktiviteten hoppes over.");
  const { data, error } = await c.supabase
    .from("ik_activity_occurrences")
    .update({
      status,
      comment: note,
      done_at: status === "planlagt" ? null : new Date().toISOString(),
      done_by: status === "planlagt" ? null : c.userId,
    })
    .eq("id", id)
    .eq("location_id", c.loc)
    .select("id");
  if (error || !data?.length) return fail("Du kan ikke endre denne aktiviteten.");
  refresh();
  return { ok: true, message: status === "utfort" ? "Markert som utført." : status === "hoppet_over" ? "Markert som hoppet over." : "Satt tilbake til planlagt." };
}
