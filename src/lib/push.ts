import "server-only";
import { createClient } from "@/lib/supabase/server";

/**
 * Varsler ansatte om vaktplan-hendelser. Lager varsel i bjellen; databasen sender push
 * videre til registrerte enheter (se migreringen «notifications»).
 */
export async function notifyEmployees(employeeIds: string[], message: { title: string; body: string; url?: string }) {
  if (employeeIds.length === 0) return 0;
  const supabase = await createClient();
  const { data } = await supabase.rpc("notify_employees", {
    employee_ids: [...new Set(employeeIds)],
    p_title: message.title,
    p_body: message.body,
    p_url: message.url ?? "/min",
  });
  return data ?? 0;
}
