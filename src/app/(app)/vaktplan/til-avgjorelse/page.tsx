import { getPrefs } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { getStaffContext } from "@/lib/data/staff";
import { Inbox } from "./Inbox";

export const metadata = { title: "Til avgjørelse" };

export default async function DecidePage() {
  const { dict } = await getPrefs();
  const ctx = await getStaffContext();
  const supabase = await createClient();
  const { data } = await supabase
    .from("requests")
    .select("id, employee_id, kind, status, message, shift_id, target_employee_id, starts_on, ends_on, payload, created_at, decided_at, shifts (starts_at, ends_at, staff_role_id)")
    .eq("location_id", ctx.locationId)
    .order("created_at", { ascending: false })
    .limit(60);
  return <Inbox crumbs={[dict.nav.vaktplan, dict.nav.tilAvgjorelse]} ctx={ctx} requests={data ?? []} />;
}
