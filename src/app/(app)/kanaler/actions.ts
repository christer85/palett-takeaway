"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/locations";
import type { Json } from "@/lib/supabase/database.types";
import { webReadiness } from "@/lib/data/channels";
import type { WebSettings } from "@/lib/channels";
import { isManagerRole } from "@/lib/roles";

export type Result = { ok: boolean; message: string };
const deny: Result = { ok: false, message: "Du har ikke tilgang til å endre kanalene." };

async function leader() {
  const { current } = await getAccess();
  return current && isManagerRole(current.role) ? current : null;
}

export async function saveWebChannel(settings: WebSettings, guestMessage: string): Promise<Result> {
  const loc = await leader();
  if (!loc) return deny;
  const s = settings;
  if (!s.pickup && !s.delivery) return { ok: false, message: "Velg henting, levering eller begge." };
  if (!Number.isInteger(s.prep_minutes) || s.prep_minutes < 5 || s.prep_minutes > 180) return { ok: false, message: "Ventetid må være mellom 5 og 180 minutter." };
  if (s.delivery_fee_ore < 0 || s.min_order_ore < 0) return { ok: false, message: "Beløp kan ikke være negative." };
  if (s.delivery && (s.delivery_radius_km <= 0 || s.delivery_radius_km > 30)) return { ok: false, message: "Leveringsområdet må være mellom 0,5 og 30 km." };
  if (!Number.isInteger(s.preorder_days) || s.preorder_days < 0 || s.preorder_days > 14) return { ok: false, message: "Forhåndsbestilling kan være 0–14 dager." };
  const message = guestMessage.trim();
  if (message.length > 200) return { ok: false, message: "Meldingen kan ha maks 200 tegn." };

  const supabase = await createClient();
  const clean: WebSettings = {
    pickup: !!s.pickup,
    delivery: !!s.delivery,
    prep_minutes: s.prep_minutes,
    delivery_fee_ore: Math.round(s.delivery_fee_ore),
    min_order_ore: Math.round(s.min_order_ore),
    delivery_radius_km: Math.round(s.delivery_radius_km * 10) / 10,
    preorder_days: s.preorder_days,
    allow_notes: !!s.allow_notes,
  };
  const { error } = await supabase
    .from("channels")
    .upsert({ location_id: loc.id, kind: "web", settings: clean as unknown as NonNullable<Json>, guest_message: message || null }, { onConflict: "location_id,kind" });
  if (error) return { ok: false, message: "Kunne ikke lagre innstillingene." };
  revalidatePath("/kanaler/nettbestilling");
  return { ok: true, message: "Innstillingene er lagret." };
}

export async function setWebStatus(status: "published" | "paused" | "unpublished"): Promise<Result> {
  const loc = await leader();
  if (!loc) return deny;
  if (status === "published") {
    const { missing } = await webReadiness(loc.id);
    if (missing.length) return { ok: false, message: `Kan ikke publisere: ${missing.map((m) => m.text.toLowerCase()).join(", ")}.` };
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("channels")
    .upsert(
      { location_id: loc.id, kind: "web", status, ...(status === "published" ? { published_at: new Date().toISOString() } : {}) },
      { onConflict: "location_id,kind" },
    );
  if (error) return { ok: false, message: "Kunne ikke endre status." };
  revalidatePath("/kanaler/nettbestilling");
  revalidatePath("/", "layout");
  return {
    ok: true,
    message: status === "published" ? "Nettbestilling er publisert." : status === "paused" ? "Nettbestilling er satt på pause." : "Nettbestilling er avpublisert.",
  };
}

/** Wolt/Foodora: registrerer ønske om tilkobling (plassholder til integrasjonen finnes). */
export async function requestPlatform(kind: "wolt" | "foodora", contact: string): Promise<Result> {
  const loc = await leader();
  if (!loc) return deny;
  const supabase = await createClient();
  const { data: existing } = await supabase.from("channels").select("settings").eq("location_id", loc.id).eq("kind", kind).maybeSingle();
  const prev = (existing?.settings ?? {}) as Record<string, Json>;
  const { error } = await supabase
    .from("channels")
    .upsert(
      { location_id: loc.id, kind, settings: { ...prev, requested_at: new Date().toISOString(), contact: contact.trim().slice(0, 200) || null } },
      { onConflict: "location_id,kind" },
    );
  if (error) return { ok: false, message: "Kunne ikke sende forespørselen." };
  revalidatePath(`/kanaler/${kind}`);
  return { ok: true, message: "Forespørselen er registrert. Vi tar kontakt." };
}

export async function cancelPlatformRequest(kind: "wolt" | "foodora"): Promise<Result> {
  const loc = await leader();
  if (!loc) return deny;
  const supabase = await createClient();
  const { data: existing } = await supabase.from("channels").select("settings").eq("location_id", loc.id).eq("kind", kind).maybeSingle();
  const rest = { ...((existing?.settings ?? {}) as Record<string, Json>) };
  delete rest.requested_at;
  delete rest.contact;
  const { error } = await supabase.from("channels").update({ settings: rest }).eq("location_id", loc.id).eq("kind", kind);
  if (error) return { ok: false, message: "Kunne ikke trekke forespørselen." };
  revalidatePath(`/kanaler/${kind}`);
  return { ok: true, message: "Forespørselen er trukket." };
}
