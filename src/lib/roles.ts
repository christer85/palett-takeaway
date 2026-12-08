import type { Database } from "@/lib/supabase/database.types";

export type AccessRole = Database["public"]["Enums"]["access_role"];

/** Leder eller full tilgang. Ansatt og felles kjøkkenbruker er ikke ledere. */
export const isManagerRole = (role: string | null | undefined) => role === "full" || role === "leader";

export const ROLE_LABEL: Record<AccessRole, string> = {
  full: "Full tilgang",
  leader: "Leder",
  employee: "Ansatt",
  kitchen: "Kjøkken (felles)",
};
