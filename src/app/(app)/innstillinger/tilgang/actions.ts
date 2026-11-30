"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAccess, type AccessRole } from "@/lib/locations";

type Result = { ok: boolean; message: string };
const ROLES: AccessRole[] = ["full", "leader", "employee"];

/** «999 99 999», «+47 999 99 999» → «4799999999». Ugyldig → null. */
function normalizePhone(input: string): string | null {
  let d = input.replace(/[^\d+]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  else if (d.startsWith("00")) d = d.slice(2);
  else if (d.length === 8) d = `47${d}`;
  return /^[1-9]\d{7,14}$/.test(d) ? d : null;
}

async function admin() {
  const { current, userId } = await getAccess();
  return current && current.role === "full" ? { loc: current.id, userId } : null;
}

async function fullCount(loc: string) {
  const supabase = await createClient();
  const { count } = await supabase.from("user_access").select("id", { count: "exact", head: true }).eq("location_id", loc).eq("role", "full");
  return count ?? 0;
}

/** Gir tilgang på e-post (innlogging med passord, eller kode på e-post første gang). Telefon kan legges til som reserve. */
export async function addAccess(input: string, role: AccessRole): Promise<Result> {
  const a = await admin();
  if (!a) return { ok: false, message: "Bare brukere med full tilgang kan gi tilgang." };
  if (!ROLES.includes(role)) return { ok: false, message: "Ugyldig rolle." };
  const value = input.trim();
  const isEmail = value.includes("@");
  const email = isEmail ? value.toLowerCase() : null;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, message: "Skriv inn en gyldig e-postadresse." };
  const phone = isEmail ? null : normalizePhone(value);
  if (!email && !phone) return { ok: false, message: "Skriv inn en e-postadresse." };

  const supabase = await createClient();
  if (email) {
    const { data: exists } = await supabase.from("user_access").select("id").eq("location_id", a.loc).eq("email", email).maybeSingle();
    if (exists) return { ok: false, message: "Denne e-postadressen har allerede tilgang." };
  }
  const { error } = await supabase.from("user_access").insert({ location_id: a.loc, email, phone, role });
  if (error) {
    if (error.code === "23505") return { ok: false, message: "Denne personen har allerede tilgang." };
    return { ok: false, message: "Kunne ikke gi tilgang." };
  }
  revalidatePath("/innstillinger/tilgang");
  return { ok: true, message: email ? "Tilgang gitt. Personen logger inn med e-postadressen sin." : "Tilgang gitt på telefonnummer." };
}

export async function updateRole(id: string, role: AccessRole): Promise<Result> {
  const a = await admin();
  if (!a) return { ok: false, message: "Bare brukere med full tilgang kan endre roller." };
  if (!ROLES.includes(role)) return { ok: false, message: "Ugyldig rolle." };
  const supabase = await createClient();
  const { data: row } = await supabase.from("user_access").select("user_id, role").eq("id", id).eq("location_id", a.loc).maybeSingle();
  if (!row) return { ok: false, message: "Fant ikke brukeren." };
  if (row.user_id === a.userId) return { ok: false, message: "Du kan ikke endre din egen rolle." };
  if (row.role === "full" && role !== "full" && (await fullCount(a.loc)) <= 1) return { ok: false, message: "Det må være minst én med full tilgang." };

  const { error } = await supabase.from("user_access").update({ role }).eq("id", id).eq("location_id", a.loc);
  if (error) return { ok: false, message: "Kunne ikke endre rollen." };
  revalidatePath("/innstillinger/tilgang");
  return { ok: true, message: "Rollen er endret." };
}

export async function removeAccess(id: string): Promise<Result> {
  const a = await admin();
  if (!a) return { ok: false, message: "Bare brukere med full tilgang kan fjerne tilgang." };
  const supabase = await createClient();
  const { data: row } = await supabase.from("user_access").select("user_id, role").eq("id", id).eq("location_id", a.loc).maybeSingle();
  if (!row) return { ok: false, message: "Fant ikke brukeren." };
  if (row.user_id === a.userId) return { ok: false, message: "Du kan ikke fjerne din egen tilgang." };
  if (row.role === "full" && (await fullCount(a.loc)) <= 1) return { ok: false, message: "Det må være minst én med full tilgang." };

  const { error } = await supabase.from("user_access").delete().eq("id", id).eq("location_id", a.loc);
  if (error) return { ok: false, message: "Kunne ikke fjerne tilgangen." };
  revalidatePath("/innstillinger/tilgang");
  return { ok: true, message: "Tilgangen er fjernet." };
}
