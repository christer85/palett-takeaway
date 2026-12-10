import { getPrefs } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { getStaffContext } from "@/lib/data/staff";
import { addDays, osloDateString } from "@/lib/format";
import { AbsenceAdmin } from "./AbsenceAdmin";

export const metadata = { title: "Fravær" };

export default async function AbsencePage({ searchParams }: PageProps<"/vaktplan/fravaer">) {
  const sp = await searchParams;
  const today = osloDateString();
  const from = typeof sp.fra === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.fra) ? sp.fra : addDays(today, -14);
  const year = Number(today.slice(0, 4));
  const { dict } = await getPrefs();
  const ctx = await getStaffContext();
  const supabase = await createClient();
  const [abs, bal, used] = await Promise.all([
    supabase.from("absences").select("id, employee_id, kind, starts_on, ends_on, days, status, note, sick_note").eq("location_id", ctx.locationId).gte("ends_on", from).order("starts_on"),
    supabase.from("vacation_balances").select("employee_id, entitled_days, carried_over_days").eq("location_id", ctx.locationId).eq("year", year),
    supabase.from("absences").select("employee_id, days").eq("location_id", ctx.locationId).eq("kind", "vacation").eq("status", "approved").gte("starts_on", `${year}-01-01`),
  ]);
  return <AbsenceAdmin crumbs={[dict.nav.vaktplan, dict.nav.fravaer]} ctx={ctx} from={from} absences={abs.data ?? []} balances={bal.data ?? []} used={used.data ?? []} />;
}
