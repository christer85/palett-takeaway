import "server-only";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/**
 * Hvem utførte registreringen («Utført av»).
 * Felles kjøkkenbruker må velge navn. Andre får seg selv hvis de ikke har valgt noen.
 * Databasen sjekker at medarbeideren hører til samme sted.
 */
export async function resolveWho(
  supabase: Supabase,
  c: { loc: string; userId: string; role: string },
  performedBy: string | null | undefined,
): Promise<{ ok: true; id: string | null } | { ok: false; message: string }> {
  const picked = performedBy && /^[0-9a-f-]{36}$/.test(performedBy) ? performedBy : null;
  if (picked) return { ok: true, id: picked };
  if (c.role === "kitchen") return { ok: false, message: "Velg navnet ditt under «Utført av»." };
  const { data } = await supabase.from("employees").select("id").eq("location_id", c.loc).eq("user_id", c.userId).eq("is_active", true).maybeSingle();
  return { ok: true, id: data?.id ?? null };
}
