"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { NOTIFICATION_KINDS } from "@/lib/notifications";

const KINDS = new Set<string>(NOTIFICATION_KINDS.map((k) => k.kind));

export async function saveNotificationPrefs(off: string[], pushOff: string[]) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return { ok: false, message: "Du er ikke logget inn." };
  const clean = (a: string[]) => [...new Set(a.filter((k) => KINDS.has(k)))];
  const { error } = await supabase.from("notification_prefs").upsert({ user_id: userId, off: clean(off), push_off: clean(pushOff) }, { onConflict: "user_id" });
  if (error) return { ok: false, message: "Kunne ikke lagre innstillingene." };
  revalidatePath("/varsler");
  return { ok: true, message: "Innstillingene er lagret." };
}

export async function markAllRead() {
  const supabase = await createClient();
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
  revalidatePath("/varsler");
}
