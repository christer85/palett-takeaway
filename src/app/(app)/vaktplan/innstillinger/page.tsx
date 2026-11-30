import { getPrefs } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { getStaffContext } from "@/lib/data/staff";
import { StaffSettings } from "./StaffSettings";

export const metadata = { title: "Innstillinger for vaktplan" };

export default async function StaffSettingsPage({ searchParams }: PageProps<"/vaktplan/innstillinger">) {
  const sp = await searchParams;
  const { dict } = await getPrefs();
  const ctx = await getStaffContext();
  const supabase = await createClient();
  const [wage, templates, access] = await Promise.all([
    supabase.from("wage_types").select("*").eq("location_id", ctx.locationId).order("sort_order"),
    supabase.from("contract_templates").select("id, name, staff_role_id, employment_type, position_pct, hourly_wage_ore").eq("location_id", ctx.locationId).order("name"),
    supabase.from("user_access").select("user_id, phone, email, role").eq("location_id", ctx.locationId).in("role", ["full", "leader"]),
  ]);
  return (
    <StaffSettings
      crumbs={[dict.nav.vaktplan, dict.nav.innstillinger]}
      tab={typeof sp.fane === "string" ? sp.fane : "generelt"}
      ctx={ctx}
      wageTypes={wage.data ?? []}
      templates={templates.data ?? []}
      leaders={(access.data ?? []).filter((a) => a.user_id).map((a) => ({ user_id: a.user_id!, phone: a.email ?? a.phone ?? "", role: a.role, name: ctx.employees.find((e) => e.user_id === a.user_id)?.name }))}
    />
  );
}
