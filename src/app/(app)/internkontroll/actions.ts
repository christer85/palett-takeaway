"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/locations";
import { userNames } from "@/lib/data/ik";
import type { IkCategory, IkSeverity, IkStatus } from "@/lib/ik";
import { isManagerRole } from "@/lib/roles";
import { resolveWho } from "@/lib/ik-who";

type Result = { ok: boolean; message: string };
const fail = (message: string) => ({ ok: false as const, message });

async function ctx() {
  const { current, userId } = await getAccess();
  if (!current || !userId) return null;
  return { loc: current.id, userId, role: current.role as string, isManager: isManagerRole(current.role), supabase: await createClient() };
}
const refresh = () => {
  revalidatePath("/internkontroll", "layout");
  revalidatePath("/");
};

const CATS: IkCategory[] = ["hms", "mattrygghet", "miljo", "kunde"];
const SEVS: IkSeverity[] = ["lav", "middels", "hoy", "kritisk"];
const clean = (s: string | null | undefined, max: number) => {
  const t = (s ?? "").trim();
  return t ? t.slice(0, max) : null;
};
const isDate = (s: string | null | undefined) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);

// Registrering ----------------------------------------------------------------

export type NewDeviation = {
  title: string;
  category: IkCategory;
  severity: IkSeverity;
  description: string;
  place: string;
  occurred_at: string; // ISO
  immediate_action: string;
  // bare ledere
  responsible_id?: string | null;
  due_date?: string | null;
  person_involved?: string;
  /** Hvem som melder (påkrevd på kjøkkenets felles innlogging) */
  performed_by?: string | null;
};

export async function createDeviation(input: NewDeviation): Promise<Result & { id?: string; locationId?: string }> {
  const c = await ctx();
  if (!c) return fail("Du er ikke logget inn.");
  const title = clean(input.title, 200);
  if (!title) return fail("Skriv en kort overskrift.");
  if (!CATS.includes(input.category)) return fail("Velg kategori.");
  if (!SEVS.includes(input.severity)) return fail("Velg alvorlighet.");
  const occurred = new Date(input.occurred_at);
  if (Number.isNaN(occurred.getTime()) || occurred.getTime() > Date.now() + 5 * 60_000) return fail("Tidspunktet kan ikke være fram i tid.");
  const who = await resolveWho(c.supabase, c, input.performed_by);
  if (!who.ok) return fail(who.message);

  const row = {
    location_id: c.loc,
    created_by: c.userId,
    performed_by: who.id,
    title,
    category: input.category,
    severity: input.severity,
    description: clean(input.description, 5000),
    place: clean(input.place, 200),
    occurred_at: occurred.toISOString(),
    immediate_action: clean(input.immediate_action, 2000),
    ...(c.isManager
      ? {
          responsible_id: input.responsible_id || null,
          due_date: isDate(input.due_date) ? input.due_date : null,
          person_involved: clean(input.person_involved, 200),
        }
      : {}),
  };
  const { data, error } = await c.supabase.from("ik_deviations").insert(row).select("id").single();
  if (error) return fail("Kunne ikke registrere avviket.");
  refresh();
  return { ok: true, message: "Avviket er registrert. Takk for at du sa fra!", id: data.id, locationId: c.loc };
}

/** Registrerer filer som allerede er lastet opp til ik-files fra nettleseren. */
export async function registerAttachments(
  deviationId: string,
  files: { path: string; file_name: string; mime_type: string; size_bytes: number }[],
): Promise<Result> {
  const c = await ctx();
  if (!c) return fail("Du er ikke logget inn.");
  const prefix = `${c.loc}/avvik/${deviationId}/`;
  const rows = files
    .filter((f) => f.path.startsWith(prefix) && !f.path.slice(prefix.length).includes("/") && f.size_bytes > 0)
    .map((f) => ({
      location_id: c.loc,
      entity: "avvik" as const,
      entity_id: deviationId,
      path: f.path,
      file_name: f.file_name.slice(0, 200),
      mime_type: f.mime_type,
      size_bytes: f.size_bytes,
      created_by: c.userId,
    }));
  if (!rows.length) return { ok: true, message: "" };
  const { error } = await c.supabase.from("ik_attachments").insert(rows);
  if (error) return fail("Bildene ble lastet opp, men kunne ikke kobles til avviket.");
  revalidatePath("/internkontroll/avvik");
  return { ok: true, message: rows.length === 1 ? "Bildet er lagt ved." : `${rows.length} bilder er lagt ved.` };
}

// Detaljer -------------------------------------------------------------------------

export async function getDeviationDetail(id: string) {
  const c = await ctx();
  if (!c) return null;
  const s = c.supabase;
  const { data: d } = await s.from("ik_deviations").select("*").eq("id", id).eq("location_id", c.loc).maybeSingle();
  if (!d) return null;
  const [actions, events, files] = await Promise.all([
    s.from("ik_deviation_actions").select("id, description, responsible_id, due_date, done_at, done_by, created_at").eq("deviation_id", id).is("deleted_at", null).order("created_at"),
    s.from("ik_deviation_events").select("id, kind, body, from_status, to_status, created_by, created_at").eq("deviation_id", id).order("created_at"),
    s.from("ik_attachments").select("id, path, file_name, mime_type").eq("entity", "avvik").eq("entity_id", id).is("deleted_at", null).order("created_at"),
  ]);
  const paths = (files.data ?? []).map((f) => f.path);
  const signed = paths.length ? (await s.storage.from("ik-files").createSignedUrls(paths, 3600)).data ?? [] : [];
  const names = await userNames([d.created_by, d.closed_by, ...(events.data ?? []).map((e) => e.created_by), ...(actions.data ?? []).map((a) => a.done_by)]);
  // Personopplysninger: «gjelder person» vises bare for ledere
  const deviation = c.isManager ? d : { ...d, person_involved: null };
  return {
    deviation,
    actions: actions.data ?? [],
    events: events.data ?? [],
    attachments: (files.data ?? []).map((f) => ({ ...f, url: signed.find((x) => x.path === f.path)?.signedUrl ?? null })),
    names,
    canManage: c.isManager,
  };
}
export type DeviationDetail = NonNullable<Awaited<ReturnType<typeof getDeviationDetail>>>;

// Behandling (bare leder/admin – RLS håndhever det samme) -----------------------------------

export type DeviationPatch = {
  title?: string;
  category?: IkCategory;
  severity?: IkSeverity;
  description?: string;
  place?: string;
  immediate_action?: string;
  cause?: string;
  person_involved?: string;
  responsible_id?: string | null;
  due_date?: string | null;
};

export async function updateDeviation(id: string, patch: DeviationPatch): Promise<Result> {
  const c = await ctx();
  if (!c?.isManager) return fail("Bare ledere kan endre avvik.");
  const p: Record<string, unknown> = {};
  if (patch.title !== undefined) {
    const t = clean(patch.title, 200);
    if (!t) return fail("Avviket må ha en overskrift.");
    p.title = t;
  }
  if (patch.category !== undefined) { if (!CATS.includes(patch.category)) return fail("Ugyldig kategori."); p.category = patch.category; }
  if (patch.severity !== undefined) { if (!SEVS.includes(patch.severity)) return fail("Ugyldig alvorlighet."); p.severity = patch.severity; }
  for (const [k, max] of [["description", 5000], ["place", 200], ["immediate_action", 2000], ["cause", 2000], ["person_involved", 200]] as const) {
    if (patch[k] !== undefined) p[k] = clean(patch[k], max);
  }
  if (patch.responsible_id !== undefined) p.responsible_id = patch.responsible_id || null;
  if (patch.due_date !== undefined) p.due_date = isDate(patch.due_date) ? patch.due_date : null;

  const { error } = await c.supabase.from("ik_deviations").update(p as never).eq("id", id).eq("location_id", c.loc);
  if (error) return fail("Kunne ikke lagre endringene.");
  refresh();
  return { ok: true, message: "Lagret." };
}

export async function setDeviationStatus(id: string, status: IkStatus, closingComment?: string): Promise<Result> {
  const c = await ctx();
  if (!c?.isManager) return fail("Bare ledere kan endre status.");
  const comment = clean(closingComment, 2000);
  if (status === "lukket") {
    if (!comment) return fail("Skriv kort hva som er gjort før avviket lukkes.");
    const { data: open } = await c.supabase.from("ik_deviation_actions").select("id").eq("deviation_id", id).is("done_at", null).is("deleted_at", null);
    if (open?.length) return fail(`Det er ${open.length} tiltak som ikke er utført. Marker dem som utført først.`);
  }
  const { error } = await c.supabase
    .from("ik_deviations")
    .update({ status, ...(status === "lukket" ? { closing_comment: comment } : {}) })
    .eq("id", id)
    .eq("location_id", c.loc);
  if (error) return fail("Kunne ikke endre status.");
  refresh();
  return { ok: true, message: status === "lukket" ? "Avviket er lukket." : status === "apen" ? "Avviket er åpnet igjen." : "Avviket er under behandling." };
}

export async function deleteDeviation(id: string): Promise<Result> {
  const c = await ctx();
  if (!c?.isManager) return fail("Bare ledere kan slette avvik.");
  const { error } = await c.supabase.from("ik_deviations").update({ deleted_at: new Date().toISOString() }).eq("id", id).eq("location_id", c.loc);
  if (error) return fail("Kunne ikke slette avviket.");
  refresh();
  return { ok: true, message: "Avviket er flyttet til arkivet." };
}

// Tiltak og kommentarer ------------------------------------------------------------------

export async function addDeviationAction(deviationId: string, description: string, responsibleId: string | null, dueDate: string | null): Promise<Result> {
  const c = await ctx();
  if (!c?.isManager) return fail("Bare ledere kan legge til tiltak.");
  const desc = clean(description, 2000);
  if (!desc) return fail("Beskriv tiltaket.");
  const { error } = await c.supabase.from("ik_deviation_actions").insert({
    location_id: c.loc,
    deviation_id: deviationId,
    description: desc,
    responsible_id: responsibleId || null,
    due_date: isDate(dueDate) ? dueDate : null,
    created_by: c.userId,
  });
  if (error) return fail("Kunne ikke legge til tiltaket.");
  // Avviket går til «under behandling» når første tiltak legges inn
  await c.supabase.from("ik_deviations").update({ status: "under_behandling" }).eq("id", deviationId).eq("status", "apen");
  await c.supabase.from("ik_deviation_events").insert({ location_id: c.loc, deviation_id: deviationId, kind: "kommentar", body: `Tiltak lagt til: ${desc}`, created_by: c.userId });
  refresh();
  return { ok: true, message: "Tiltaket er lagt til." };
}

export async function setActionDone(actionId: string, done: boolean): Promise<Result> {
  const c = await ctx();
  if (!c) return fail("Du er ikke logget inn.");
  const { data, error } = await c.supabase
    .from("ik_deviation_actions")
    .update({ done_at: done ? new Date().toISOString() : null, done_by: done ? c.userId : null })
    .eq("id", actionId)
    .eq("location_id", c.loc)
    .select("id");
  if (error || !data?.length) return fail("Du kan ikke endre dette tiltaket.");
  refresh();
  return { ok: true, message: done ? "Tiltaket er markert som utført." : "Tiltaket er markert som ikke utført." };
}

export async function addDeviationComment(deviationId: string, body: string): Promise<Result> {
  const c = await ctx();
  if (!c) return fail("Du er ikke logget inn.");
  const text = clean(body, 2000);
  if (!text) return fail("Skriv en kommentar.");
  const { error } = await c.supabase
    .from("ik_deviation_events")
    .insert({ location_id: c.loc, deviation_id: deviationId, kind: "kommentar", body: text, created_by: c.userId });
  if (error) return fail("Kunne ikke lagre kommentaren.");
  revalidatePath("/internkontroll/avvik");
  return { ok: true, message: "Kommentaren er lagt til." };
}
