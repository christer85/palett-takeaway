import { getPrefs } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { getStaffContext } from "@/lib/data/staff";
import { osloDateString } from "@/lib/format";
import { EmployeesView } from "./EmployeesView";

export const metadata = { title: "Medarbeidere" };

export default async function EmployeesPage() {
  const { dict } = await getPrefs();
  const ctx = await getStaffContext();
  const supabase = await createClient();
  const year = Number(osloDateString().slice(0, 4));
  const [balances, access] = await Promise.all([
    supabase.from("vacation_balances").select("employee_id, entitled_days, carried_over_days").eq("location_id", ctx.locationId).eq("year", year),
    supabase.from("user_access").select("phone, email, role").eq("location_id", ctx.locationId),
  ]);
  return <EmployeesView crumbs={[dict.nav.vaktplan, dict.nav.medarbeidere]} ctx={ctx} balances={balances.data ?? []} access={access.data ?? []} />;
}
