"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/locations";

export async function saveMyName(name: string): Promise<{ ok: boolean; message: string }> {
  const { userId } = await getAccess();
  if (!userId) return { ok: false, message: "Du er ikke logget inn." };
  const n = name.trim().replace(/\s+/g, " ");
  if (n.length > 80) return { ok: false, message: "Navnet kan ha maks 80 tegn." };
  const supabase = await createClient();
  // RLS: «Endre seg selv» – bare egen rad
  const { error } = await supabase.from("users").update({ name: n || null }).eq("id", userId);
  if (error) return { ok: false, message: "Kunne ikke lagre navnet." };
  revalidatePath("/", "layout");
  return { ok: true, message: n ? "Navnet er lagret." : "Navnet er fjernet." };
}

/** Logger ut på alle enheter (f.eks. hvis en telefon er mistet). */
export async function signOutEverywhere(): Promise<{ ok: boolean; message: string }> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut({ scope: "global" });
  if (error) return { ok: false, message: "Kunne ikke logge ut overalt." };
  return { ok: true, message: "Du er logget ut på alle enheter." };
}
