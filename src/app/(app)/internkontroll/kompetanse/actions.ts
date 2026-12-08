"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/locations";
import { isManagerRole } from "@/lib/roles";

type Result = { ok: boolean; message: string };
const fail = (message: string): Result => ({ ok: false, message });
const isDate = (s: string | null | undefined) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);

async function manager() {
  const { current, userId } = await getAccess();
  if (!current || !userId || !isManagerRole(current.role)) return null;
  return { loc: current.id, userId, supabase: await createClient() };
}

export type CertInput = { id?: string; employee_id: string; title: string; issuer: string; taken_on: string | null; expires_on: string | null; note: string };

export async function saveCertification(input: CertInput): Promise<Result> {
  const m = await manager();
  if (!m) return fail("Bare ledere kan registrere kompetanse.");
  const title = input.title.trim().slice(0, 200);
  if (!title) return fail("Skriv hvilket kurs eller sertifikat.");
  if (!input.employee_id) return fail("Velg medarbeider.");
  const taken = isDate(input.taken_on) ? input.taken_on : null;
  const expires = isDate(input.expires_on) ? input.expires_on : null;
  if (taken && expires && expires < taken) return fail("Utløpsdato må være etter dato tatt.");
  const row = { employee_id: input.employee_id, title, issuer: input.issuer.trim().slice(0, 200) || null, taken_on: taken, expires_on: expires, note: input.note.trim().slice(0, 1000) || null };
  const { error } = input.id
    ? await m.supabase.from("ik_certifications").update(row).eq("id", input.id).eq("location_id", m.loc)
    : await m.supabase.from("ik_certifications").insert({ ...row, location_id: m.loc, created_by: m.userId });
  if (error) return fail("Kunne ikke lagre.");
  revalidatePath("/internkontroll", "layout");
  revalidatePath("/");
  return { ok: true, message: input.id ? "Lagret." : "Kompetansen er registrert." };
}

export async function archiveCertification(id: string): Promise<Result> {
  const m = await manager();
  if (!m) return fail("Bare ledere kan fjerne.");
  const { error } = await m.supabase.from("ik_certifications").update({ deleted_at: new Date().toISOString() }).eq("id", id).eq("location_id", m.loc);
  if (error) return fail("Kunne ikke fjerne.");
  revalidatePath("/internkontroll", "layout");
  return { ok: true, message: "Fjernet." };
}
