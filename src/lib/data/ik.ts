import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/locations";
import { isManagerRole } from "@/lib/roles";

/** Hvem er innlogget i internkontrollen, og hvem kan settes som ansvarlig. */
export const getIkContext = cache(async () => {
  const { current, userId } = await getAccess();
  const loc = current!.id;
  const isManager = isManagerRole(current!.role);
  const supabase = await createClient();
  const [emps, me, staff] = await Promise.all([
    supabase.from("employees").select("id, first_name, last_name, user_id").eq("location_id", loc).eq("is_active", true).order("first_name"),
    supabase.from("employees").select("id").eq("location_id", loc).eq("user_id", userId!).maybeSingle(),
    // «Hvem er du?»: aktive medarbeidere, de med vakt i dag først
    supabase.rpc("ik_staff_today", { p_location: loc }),
  ]);
  const employees = (emps.data ?? []).map((e) => ({ id: e.id, name: `${e.first_name} ${e.last_name}`.trim(), user_id: e.user_id }));
  return { locationId: loc, userId: userId!, isManager, isAdmin: current!.role === "full", isKitchen: current!.role === "kitchen", myEmployeeId: me.data?.id ?? null, employees, staff: staff.data ?? [] };
});
export type IkContext = Awaited<ReturnType<typeof getIkContext>>;

export const DEVIATION_LIST_FIELDS =
  "id, year, number, title, category, severity, status, occurred_at, due_date, responsible_id, source, created_by, created_at, closed_at, deleted_at" as const;

export async function getDeviations(locationId: string, archived = false) {
  const supabase = await createClient();
  let q = supabase.from("ik_deviations").select(DEVIATION_LIST_FIELDS).eq("location_id", locationId).order("occurred_at", { ascending: false }).limit(500);
  q = archived ? q.not("deleted_at", "is", null) : q.is("deleted_at", null);
  const { data, error } = await q;
  if (error) throw new Error(`Kunne ikke hente avvik: ${error.message}`);
  return data ?? [];
}
export type DeviationRow = Awaited<ReturnType<typeof getDeviations>>[number];

/** Navn på brukere (for «registrert av» og tidslinje). RLS: kolleger på samme sted. */
export async function userNames(ids: (string | null)[]) {
  const unique = [...new Set(ids.filter((x): x is string => !!x))];
  if (!unique.length) return {} as Record<string, string>;
  const supabase = await createClient();
  const [users, emps] = await Promise.all([
    supabase.from("users").select("id, name, email, phone").in("id", unique),
    supabase.from("employees").select("user_id, first_name, last_name").in("user_id", unique),
  ]);
  const out: Record<string, string> = {};
  for (const u of users.data ?? []) out[u.id] = u.email || u.phone || "Ukjent";
  for (const e of emps.data ?? []) if (e.user_id) out[e.user_id] = `${e.first_name} ${e.last_name}`.trim();
  for (const u of users.data ?? []) if (u.name) out[u.id] = u.name; // navnet brukeren selv har satt, vinner
  return out;
}

export async function getIkDashboard(locationId: string) {
  const supabase = await createClient();
  // Sørg for at årshjulet har forekomster for denne og neste måned
  const now = new Date();
  const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString().slice(0, 10);
  const to = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 2, 0)).toISOString().slice(0, 10);
  await supabase.rpc("ik_generate_occurrences", { loc: locationId, p_from: from, p_to: to });
  const { data, error } = await supabase.rpc("ik_dashboard", { loc: locationId });
  if (error) throw new Error(`Kunne ikke hente oversikt: ${error.message}`);
  return data as unknown as IkDashboard;
}

export type IkDashboard = {
  open_deviations: { total: number; overdue: number; by_severity: Partial<Record<"lav" | "middels" | "hoy" | "kritisk", number>> };
  risk_levels: Partial<Record<"lav" | "middels" | "hoy", number>>;
  reviews_due: number;
  overdue_activities: number;
  month_activities: { id: string; title: string; due_date: string; status: "planlagt" | "utfort" | "hoppet_over" }[];
  expiring_certifications: number;
  temperature_today: { units: number; logged: number };
};
