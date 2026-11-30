import { notFound } from "next/navigation";
import { getPrefs } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { getIkContext } from "@/lib/data/ik";
import { IkSettingsView } from "./IkSettingsView";

export const metadata = { title: "Innstillinger for internkontroll" };

export default async function IkSettingsPage() {
  const ctx = await getIkContext();
  if (!ctx.isManager) notFound();
  const { dict } = await getPrefs();
  const supabase = await createClient();
  const { data } = await supabase
    .from("ik_settings")
    .select("hms_responsible_id, safety_rep_id, general_manager_id, food_safety_responsible_id, daily_check_hour")
    .eq("location_id", ctx.locationId)
    .maybeSingle();
  return (
    <IkSettingsView
      crumbs={[dict.nav.internkontroll, dict.nav.ikInnstillinger]}
      employees={ctx.employees}
      values={{
        general_manager_id: data?.general_manager_id ?? "",
        hms_responsible_id: data?.hms_responsible_id ?? "",
        safety_rep_id: data?.safety_rep_id ?? "",
        food_safety_responsible_id: data?.food_safety_responsible_id ?? "",
      }}
      checkHour={data?.daily_check_hour ?? 14}
    />
  );
}
