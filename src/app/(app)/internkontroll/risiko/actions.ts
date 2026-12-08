"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/locations";
import { addDays, osloDateString } from "@/lib/format";
import type { IkCategory } from "@/lib/ik";
import { isManagerRole } from "@/lib/roles";

type Result = { ok: boolean; message: string; id?: string };
const fail = (message: string): Result => ({ ok: false, message });
const clean = (s: string | null | undefined, max: number) => {
  const t = (s ?? "").trim();
  return t ? t.slice(0, max) : null;
};
const isDate = (s: string | null | undefined) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);
const CATS: IkCategory[] = ["hms", "mattrygghet", "miljo", "kunde"];

async function manager() {
  const { current, userId } = await getAccess();
  if (!current || !userId || !isManagerRole(current.role)) return null;
  return { loc: current.id, userId, supabase: await createClient() };
}
const refresh = () => {
  revalidatePath("/internkontroll", "layout");
  revalidatePath("/");
};

export type AssessmentInput = { id?: string; title: string; area: string; category: IkCategory; description: string; next_review_on: string | null };

export async function saveAssessment(input: AssessmentInput): Promise<Result> {
  const m = await manager();
  if (!m) return fail("Bare ledere kan endre risikoanalyser.");
  const title = clean(input.title, 200);
  if (!title) return fail("Gi analysen en tittel.");
  if (!CATS.includes(input.category)) return fail("Velg kategori.");
  const row = {
    title,
    area: clean(input.area, 200),
    category: input.category,
    description: clean(input.description, 5000),
    next_review_on: isDate(input.next_review_on) ? input.next_review_on : null,
  };
  if (input.id) {
    const { error } = await m.supabase.from("ik_risk_assessments").update(row).eq("id", input.id).eq("location_id", m.loc);
    if (error) return fail("Kunne ikke lagre.");
    refresh();
    return { ok: true, message: "Lagret.", id: input.id };
  }
  const { data, error } = await m.supabase
    .from("ik_risk_assessments")
    .insert({ ...row, location_id: m.loc, created_by: m.userId, next_review_on: row.next_review_on ?? addDays(osloDateString(), 365) })
    .select("id")
    .single();
  if (error) return fail("Kunne ikke opprette analysen.");
  refresh();
  return { ok: true, message: "Risikoanalysen er opprettet. Legg til farer.", id: data.id };
}

/** Godkjenner analysen: settes som gjennomgått i dag, neste revisjon om ett år. */
export async function approveAssessment(id: string): Promise<Result> {
  const m = await manager();
  if (!m) return fail("Bare ledere kan godkjenne.");
  const today = osloDateString();
  const { error } = await m.supabase
    .from("ik_risk_assessments")
    .update({ approved_at: new Date().toISOString(), approved_by: m.userId, reviewed_on: today, next_review_on: addDays(today, 365) })
    .eq("id", id)
    .eq("location_id", m.loc);
  if (error) return fail("Kunne ikke godkjenne.");
  refresh();
  return { ok: true, message: "Analysen er godkjent. Neste revisjon er om ett år." };
}

export async function archiveAssessment(id: string): Promise<Result> {
  const m = await manager();
  if (!m) return fail("Bare ledere kan slette.");
  const { error } = await m.supabase.from("ik_risk_assessments").update({ deleted_at: new Date().toISOString() }).eq("id", id).eq("location_id", m.loc);
  if (error) return fail("Kunne ikke slette.");
  refresh();
  return { ok: true, message: "Analysen er flyttet til arkivet." };
}

export type ItemInput = {
  id?: string;
  assessment_id: string;
  hazard: string;
  consequence_text: string;
  existing_measures: string;
  probability: number;
  consequence: number;
};

export async function saveRiskItem(input: ItemInput): Promise<Result> {
  const m = await manager();
  if (!m) return fail("Bare ledere kan endre risikoanalyser.");
  const hazard = clean(input.hazard, 300);
  if (!hazard) return fail("Beskriv faren.");
  const p = Math.round(input.probability), k = Math.round(input.consequence);
  if (p < 1 || p > 5 || k < 1 || k > 5) return fail("Velg sannsynlighet og konsekvens (1–5).");
  const row = { hazard, consequence_text: clean(input.consequence_text, 1000), existing_measures: clean(input.existing_measures, 2000), probability: p, consequence: k };
  const { error } = input.id
    ? await m.supabase.from("ik_risk_items").update(row).eq("id", input.id).eq("location_id", m.loc)
    : await m.supabase.from("ik_risk_items").insert({ ...row, location_id: m.loc, assessment_id: input.assessment_id, created_by: m.userId });
  if (error) return fail("Kunne ikke lagre faren.");
  // En endret analyse er ikke lenger godkjent
  await m.supabase.from("ik_risk_assessments").update({ approved_at: null, approved_by: null }).eq("id", input.assessment_id).eq("location_id", m.loc);
  refresh();
  return { ok: true, message: input.id ? "Faren er oppdatert." : "Faren er lagt til." };
}

export async function archiveRiskItem(id: string, assessmentId: string): Promise<Result> {
  const m = await manager();
  if (!m) return fail("Bare ledere kan slette.");
  const { error } = await m.supabase.from("ik_risk_items").update({ deleted_at: new Date().toISOString() }).eq("id", id).eq("location_id", m.loc);
  if (error) return fail("Kunne ikke slette.");
  await m.supabase.from("ik_risk_assessments").update({ approved_at: null, approved_by: null }).eq("id", assessmentId).eq("location_id", m.loc);
  refresh();
  return { ok: true, message: "Faren er fjernet." };
}

export async function addRiskAction(itemId: string, description: string, responsibleId: string | null, due: string | null): Promise<Result> {
  const m = await manager();
  if (!m) return fail("Bare ledere kan legge til tiltak.");
  const d = clean(description, 2000);
  if (!d) return fail("Beskriv tiltaket.");
  const { error } = await m.supabase.from("ik_risk_actions").insert({
    location_id: m.loc, item_id: itemId, description: d, responsible_id: responsibleId || null, due_date: isDate(due) ? due : null, created_by: m.userId,
  });
  if (error) return fail("Kunne ikke legge til tiltaket.");
  refresh();
  return { ok: true, message: "Tiltaket er lagt til." };
}

export async function setRiskActionDone(id: string, done: boolean): Promise<Result> {
  const m = await manager();
  if (!m) return fail("Bare ledere kan endre tiltak.");
  const { error } = await m.supabase.from("ik_risk_actions").update({ done_at: done ? new Date().toISOString() : null }).eq("id", id).eq("location_id", m.loc);
  if (error) return fail("Kunne ikke oppdatere tiltaket.");
  refresh();
  return { ok: true, message: done ? "Tiltaket er utført." : "Tiltaket er åpnet igjen." };
}

// Vedlegg (PDF/bilder), f.eks. eksisterende HACCP-plan eller risikovurdering ----------------

/** Kobler filer som allerede er lastet opp til ik-files (sti <sted>/risiko/<analyse>/<fil>) til analysen. */
export async function registerRiskFiles(assessmentId: string, files: { path: string; file_name: string; mime_type: string; size_bytes: number }[]): Promise<Result> {
  const c = await manager();
  if (!c) return fail("Bare ledere kan legge ved filer.");
  const prefix = `${c.loc}/risiko/${assessmentId}/`;
  const rows = files
    .filter((f) => f.path.startsWith(prefix) && !f.path.slice(prefix.length).includes("/") && f.size_bytes > 0)
    .map((f) => ({ location_id: c.loc, entity: "risiko" as const, entity_id: assessmentId, path: f.path, file_name: f.file_name.slice(0, 200), mime_type: f.mime_type, size_bytes: f.size_bytes, created_by: c.userId }));
  if (!rows.length) return fail("Ingen filer ble lastet opp.");
  const { error } = await c.supabase.from("ik_attachments").insert(rows);
  if (error) return fail("Filen ble lastet opp, men kunne ikke kobles til analysen.");
  refresh();
  return { ok: true, message: rows.length === 1 ? "Filen er lagt ved." : `${rows.length} filer er lagt ved.` };
}

/** Fjerner et vedlegg (myk sletting – ligger fortsatt i arkivet). */
export async function removeRiskFile(id: string): Promise<Result> {
  const c = await manager();
  if (!c) return fail("Bare ledere kan fjerne filer.");
  const { error } = await c.supabase.from("ik_attachments").update({ deleted_at: new Date().toISOString() }).eq("id", id).eq("entity", "risiko").eq("location_id", c.loc);
  if (error) return fail("Kunne ikke fjerne filen.");
  refresh();
  return { ok: true, message: "Filen er fjernet." };
}
