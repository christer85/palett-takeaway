import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

/**
 * Supabase med hemmelig nøkkel (omgår RLS). Brukes BARE på serveren, og bare til
 * brukeradministrasjon (invitasjoner). Krever SUPABASE_SECRET_KEY i miljøvariablene.
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) return null;
  return createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
