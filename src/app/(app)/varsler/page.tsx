import { getPrefs } from "@/lib/i18n/server";
import { getAccess } from "@/lib/locations";
import { createClient } from "@/lib/supabase/server";
import { NOTIFICATION_FIELDS } from "@/lib/notifications";
import { NotificationsView } from "./NotificationsView";
import { isManagerRole } from "@/lib/roles";

export const metadata = { title: "Varsler" };

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ fane?: string }> }) {
  const { fane } = await searchParams;
  const { dict } = await getPrefs();
  const access = await getAccess();
  const supabase = await createClient();
  const [list, prefs, settings] = await Promise.all([
    supabase.from("notifications").select(NOTIFICATION_FIELDS).order("created_at", { ascending: false }).limit(100),
    supabase.from("notification_prefs").select("off, push_off").maybeSingle(),
    supabase.from("ik_settings").select("daily_check_hour").eq("location_id", access.current!.id).maybeSingle(),
  ]);
  return (
    <NotificationsView
      crumbs={[dict.nav.varsler]}
      tab={fane === "innstillinger" ? "settings" : "list"}
      items={list.data ?? []}
      off={prefs.data?.off ?? []}
      pushOff={prefs.data?.push_off ?? []}
      isManager={isManagerRole(access.current!.role)}
      checkHour={settings.data?.daily_check_hour ?? 14}
    />
  );
}
