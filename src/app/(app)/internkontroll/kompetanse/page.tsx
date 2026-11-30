import { getPrefs } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { getIkContext } from "@/lib/data/ik";
import { osloDateString } from "@/lib/format";
import { CompetenceView } from "./CompetenceView";

export const metadata = { title: "Kompetanse" };

export default async function CompetencePage() {
  const { dict } = await getPrefs();
  const ctx = await getIkContext();
  const supabase = await createClient();
  // RLS: ansatte får bare egne sertifikater
  const { data } = await supabase
    .from("ik_certifications")
    .select("id, employee_id, title, issuer, taken_on, expires_on, note")
    .eq("location_id", ctx.locationId)
    .is("deleted_at", null)
    .order("expires_on", { ascending: true, nullsFirst: false });
  const employees = ctx.isManager ? ctx.employees : ctx.employees.filter((e) => e.id === ctx.myEmployeeId);
  return (
    <CompetenceView
      crumbs={[dict.nav.internkontroll, dict.nav.kompetanse]}
      isManager={ctx.isManager}
      employees={employees}
      certs={data ?? []}
      today={osloDateString()}
      hasEmployeeCard={!!ctx.myEmployeeId}
    />
  );
}
