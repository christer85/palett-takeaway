"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/locations";
import { ARCHIVE_TABLES, type ArchiveTable } from "./tables";
import { isManagerRole } from "@/lib/roles";

export async function restoreItem(table: ArchiveTable, id: string): Promise<{ ok: boolean; message: string }> {
  const { current } = await getAccess();
  if (!current || !isManagerRole(current.role)) return { ok: false, message: "Bare ledere kan gjenopprette." };
  if (!(table in ARCHIVE_TABLES)) return { ok: false, message: "Ugyldig." };
  const supabase = await createClient();
  const patch: Record<string, unknown> = { deleted_at: null };
  if (table === "ik_cold_units" || table === "ik_cleaning_checklists" || table === "ik_activities") patch.is_active = true;
  const { error } = await supabase.from(table).update(patch as never).eq("id", id).eq("location_id", current.id);
  if (error) return { ok: false, message: "Kunne ikke gjenopprette." };
  revalidatePath("/internkontroll", "layout");
  revalidatePath("/");
  return { ok: true, message: "Gjenopprettet." };
}
