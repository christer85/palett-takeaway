"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/locations";
import { isManagerRole } from "@/lib/roles";

type Result = { ok: boolean; message: string; id?: string };
const fail = (message: string): Result => ({ ok: false, message });
const CATS = ["hms", "ikmat", "personal", "annet"];

async function ctx() {
  const { current, userId } = await getAccess();
  if (!current || !userId) return null;
  return { loc: current.id, userId, isManager: isManagerRole(current.role), supabase: await createClient() };
}
const refresh = () => {
  revalidatePath("/internkontroll", "layout");
};

export async function createHandbook(title: string, category: string): Promise<Result> {
  const c = await ctx();
  if (!c?.isManager) return fail("Bare ledere kan lage håndbøker.");
  const t = title.trim().slice(0, 200);
  if (!t) return fail("Gi håndboken en tittel.");
  if (!CATS.includes(category)) return fail("Velg kategori.");
  const { data, error } = await c.supabase.from("ik_handbooks").insert({ location_id: c.loc, title: t, category, created_by: c.userId }).select("id").single();
  if (error) return fail("Kunne ikke lage håndboken.");
  await c.supabase.from("ik_handbook_versions").insert({ location_id: c.loc, handbook_id: data.id, version_no: 1, content: "", created_by: c.userId });
  refresh();
  return { ok: true, message: "Håndboken er laget. Skriv innholdet og publiser.", id: data.id };
}

export async function updateHandbook(id: string, title: string, category: string): Promise<Result> {
  const c = await ctx();
  if (!c?.isManager) return fail("Bare ledere kan endre håndbøker.");
  const t = title.trim().slice(0, 200);
  if (!t || !CATS.includes(category)) return fail("Fyll inn tittel og kategori.");
  const { error } = await c.supabase.from("ik_handbooks").update({ title: t, category }).eq("id", id).eq("location_id", c.loc);
  if (error) return fail("Kunne ikke lagre.");
  refresh();
  return { ok: true, message: "Lagret." };
}

/** Lagrer utkast. Finnes det ikke et upublisert utkast, lages en ny versjon. */
export async function saveDraft(handbookId: string, content: string, changeNote: string, requiresAck: boolean): Promise<Result> {
  const c = await ctx();
  if (!c?.isManager) return fail("Bare ledere kan skrive håndbøker.");
  if (content.length > 200_000) return fail("Teksten er for lang.");
  const { data: versions } = await c.supabase
    .from("ik_handbook_versions").select("id, version_no, published_at").eq("handbook_id", handbookId).is("deleted_at", null).order("version_no", { ascending: false });
  const draft = versions?.find((v) => !v.published_at);
  const row = { content, change_note: changeNote.trim().slice(0, 1000) || null, requires_ack: requiresAck };
  if (draft) {
    const { error } = await c.supabase.from("ik_handbook_versions").update(row).eq("id", draft.id);
    if (error) return fail("Kunne ikke lagre utkastet.");
    refresh();
    return { ok: true, message: "Utkastet er lagret.", id: draft.id };
  }
  const next = (versions?.[0]?.version_no ?? 0) + 1;
  const { data, error } = await c.supabase
    .from("ik_handbook_versions").insert({ ...row, location_id: c.loc, handbook_id: handbookId, version_no: next, created_by: c.userId }).select("id").single();
  if (error) return fail("Kunne ikke lagre utkastet.");
  refresh();
  return { ok: true, message: `Utkast til versjon ${next} er lagret.`, id: data.id };
}

export async function publishVersion(handbookId: string, versionId: string): Promise<Result> {
  const c = await ctx();
  if (!c?.isManager) return fail("Bare ledere kan publisere.");
  const { data: v } = await c.supabase.from("ik_handbook_versions").select("content, published_at, version_no").eq("id", versionId).eq("handbook_id", handbookId).maybeSingle();
  if (!v) return fail("Fant ikke utkastet.");
  if (v.published_at) return fail("Versjonen er allerede publisert.");
  if (!v.content?.trim()) return fail("Skriv innhold før du publiserer.");
  const { error } = await c.supabase.from("ik_handbook_versions").update({ published_at: new Date().toISOString(), published_by: c.userId }).eq("id", versionId);
  if (error) return fail("Kunne ikke publisere.");
  await c.supabase.from("ik_handbooks").update({ current_version_id: versionId }).eq("id", handbookId).eq("location_id", c.loc);
  refresh();
  return { ok: true, message: `Versjon ${v.version_no} er publisert.` };
}

export async function saveAndPublish(handbookId: string, content: string, changeNote: string, requiresAck: boolean): Promise<Result> {
  const s = await saveDraft(handbookId, content, changeNote, requiresAck);
  if (!s.ok || !s.id) return s;
  return publishVersion(handbookId, s.id);
}

export async function acknowledge(versionId: string): Promise<Result> {
  const c = await ctx();
  if (!c) return fail("Du er ikke logget inn.");
  const { current } = await getAccess();
  if (current?.role === "kitchen") return fail("Bekreft lesing på din egen innlogging, ikke på kjøkkenets felles bruker.");
  const { error } = await c.supabase.from("ik_handbook_acks").insert({ location_id: c.loc, version_id: versionId, user_id: c.userId, created_by: c.userId });
  if (error && error.code !== "23505") return fail("Kunne ikke registrere kvitteringen.");
  refresh();
  return { ok: true, message: "Takk! Det er registrert at du har lest og forstått." };
}

export async function archiveHandbook(id: string): Promise<Result> {
  const c = await ctx();
  if (!c?.isManager) return fail("Bare ledere kan slette.");
  const { error } = await c.supabase.from("ik_handbooks").update({ deleted_at: new Date().toISOString() }).eq("id", id).eq("location_id", c.loc);
  if (error) return fail("Kunne ikke slette.");
  refresh();
  return { ok: true, message: "Håndboken er flyttet til arkivet." };
}
