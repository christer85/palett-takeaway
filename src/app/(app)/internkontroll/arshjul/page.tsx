import { getPrefs } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { getIkContext, userNames } from "@/lib/data/ik";
import { addDays, osloDateString } from "@/lib/format";
import { YearWheelView } from "./YearWheelView";

export const metadata = { title: "Årshjul" };

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function YearWheelPage({ searchParams }: { searchParams: SP }) {
  const { dict } = await getPrefs();
  const sp = await searchParams;
  const ctx = await getIkContext();
  const supabase = await createClient();
  const today = osloDateString();
  const month = typeof sp.mnd === "string" && /^\d{4}-\d{2}$/.test(sp.mnd) ? sp.mnd : today.slice(0, 7);
  const from = `${month}-01`;
  const [y, m] = month.split("-").map(Number);
  const to = addDays(new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10), -1);

  await supabase.rpc("ik_generate_occurrences", { loc: ctx.locationId, p_from: from, p_to: to });

  const [activities, occ, overdue] = await Promise.all([
    supabase.from("ik_activities").select("id, title, description, category, frequency, interval_count, start_date, end_date, responsible_id, remind_days_before, is_active").eq("location_id", ctx.locationId).is("deleted_at", null).order("title"),
    supabase.from("ik_activity_occurrences").select("id, activity_id, due_date, status, done_at, done_by, comment").eq("location_id", ctx.locationId).is("deleted_at", null).gte("due_date", from).lte("due_date", to).order("due_date"),
    supabase.from("ik_activity_occurrences").select("id, activity_id, due_date, status, done_at, done_by, comment").eq("location_id", ctx.locationId).is("deleted_at", null).eq("status", "planlagt").lt("due_date", from < today ? from : today).order("due_date").limit(50),
  ]);
  const names = await userNames([...(occ.data ?? []), ...(overdue.data ?? [])].map((o) => o.done_by));

  return (
    <YearWheelView
      crumbs={[dict.nav.internkontroll, dict.nav.arshjul]}
      isManager={ctx.isManager}
      myEmployeeId={ctx.myEmployeeId}
      employees={ctx.employees}
      month={month}
      today={today}
      activities={activities.data ?? []}
      occurrences={occ.data ?? []}
      overdue={(overdue.data ?? []).filter((o) => o.due_date < today)}
      names={names}
    />
  );
}
