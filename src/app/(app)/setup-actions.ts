"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/locations";
import { isManagerRole } from "@/lib/roles";

/** «Be om oppstart» for betaling på nett eller kasse. Plassholder til ekte integrasjoner kobles på. */
export async function requestSetup(target: "payment" | "till") {
  const { current } = await getAccess();
  if (!current || !isManagerRole(current.role)) return { ok: false as const };

  const supabase = await createClient();
  const { error } =
    target === "payment"
      ? await supabase.from("settings").update({ online_payment_status: "requested" }).eq("location_id", current.id)
      : await supabase.from("tills").update({ status: "requested" }).eq("location_id", current.id).eq("status", "not_connected");

  if (error) return { ok: false as const };
  revalidatePath("/", "layout");
  return { ok: true as const };
}
