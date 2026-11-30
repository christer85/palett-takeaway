import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { COOKIE } from "@/lib/cookies";
import type { Database } from "@/lib/supabase/database.types";

export type AccessRole = Database["public"]["Enums"]["access_role"];
export type Location = { id: string; name: string; short: string; role: AccessRole };

/**
 * Stedene innlogget bruker har tilgang til (via user_access) og det valgte stedet.
 * Valgt sted ligger i informasjonskapselen palett_location; faller tilbake til første sted.
 * cache() gjør at layout og sider deler ett oppslag per forespørsel.
 */
export type Access = { userId: string | null; phone: string; email: string; name: string; locations: Location[]; current: Location | null };

export const getAccess = cache(async (): Promise<Access> => {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return { userId: null, phone: "", email: "", name: "", locations: [], current: null };

  const [{ data, error }, me] = await Promise.all([
    supabase.from("user_access").select("role, location:locations (id, name, short_name)").eq("user_id", userId),
    supabase.from("users").select("name").eq("id", userId).maybeSingle(),
  ]);
  if (error) throw new Error(`Kunne ikke hente tilgang: ${error.message}`);

  const locations: Location[] = (data ?? [])
    .filter((r) => r.location)
    .map((r) => ({ id: r.location!.id, name: r.location!.name, short: r.location!.short_name, role: r.role }))
    .sort((a, b) => a.name.localeCompare(b.name, "nb"));

  const selected = (await cookies()).get(COOKIE.location)?.value;
  const current = locations.find((l) => l.id === selected) ?? locations[0] ?? null;

  return {
    userId,
    phone: (claims!.claims.phone as string | undefined) ?? "",
    email: (claims!.claims.email as string | undefined) ?? "",
    name: me.data?.name ?? "",
    locations,
    current,
  };
});
