"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/locations";
import { isManagerRole } from "@/lib/roles";

export type IkRoles = { general_manager_id: string; hms_responsible_id: string; safety_rep_id: string; food_safety_responsible_id: string };

export async function saveIkRoles(v: IkRoles): Promise<{ ok: boolean; message: string }> {
  const { current } = await getAccess();
  if (!current || !isManagerRole(current.role)) return { ok: false, message: "Bare ledere kan endre dette." };
  const supabase = await createClient();
  const { error } = await supabase.from("ik_settings").upsert(
    {
      location_id: current.id,
      general_manager_id: v.general_manager_id || null,
      hms_responsible_id: v.hms_responsible_id || null,
      safety_rep_id: v.safety_rep_id || null,
      food_safety_responsible_id: v.food_safety_responsible_id || null,
    },
    { onConflict: "location_id" },
  );
  if (error) return { ok: false, message: "Kunne ikke lagre." };
  revalidatePath("/internkontroll", "layout");
  return { ok: true, message: "Rollene er lagret." };
}

export async function saveDailyCheckHour(hour: number): Promise<{ ok: boolean; message: string }> {
  const { current } = await getAccess();
  if (!current || !isManagerRole(current.role)) return { ok: false, message: "Bare ledere kan endre dette." };
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) return { ok: false, message: "Ugyldig klokkeslett." };
  const supabase = await createClient();
  const { error } = await supabase.from("ik_settings").upsert({ location_id: current.id, daily_check_hour: hour }, { onConflict: "location_id" });
  if (error) return { ok: false, message: "Kunne ikke lagre." };
  revalidatePath("/internkontroll", "layout");
  revalidatePath("/varsler");
  return { ok: true, message: `Daglig sjekk kjører nå kl. ${String(hour).padStart(2, "0")}:00.` };
}
