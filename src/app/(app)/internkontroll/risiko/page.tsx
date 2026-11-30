import { getPrefs } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { getIkContext } from "@/lib/data/ik";
import { RiskListView } from "./RiskListView";

export const metadata = { title: "Risikoanalyser" };

export default async function RiskPage() {
  const { dict } = await getPrefs();
  const ctx = await getIkContext();
  const supabase = await createClient();
  const [assessments, items] = await Promise.all([
    supabase.from("ik_risk_assessments").select("id, title, area, category, next_review_on, reviewed_on, approved_at").eq("location_id", ctx.locationId).is("deleted_at", null).order("title"),
    supabase.from("ik_risk_items").select("assessment_id, level, score").eq("location_id", ctx.locationId).is("deleted_at", null),
  ]);
  return (
    <RiskListView
      crumbs={[dict.nav.internkontroll, dict.nav.risiko]}
      isManager={ctx.isManager}
      assessments={(assessments.data ?? []).map((a) => {
        const its = (items.data ?? []).filter((i) => i.assessment_id === a.id);
        return { ...a, counts: { lav: its.filter((i) => i.level === "lav").length, middels: its.filter((i) => i.level === "middels").length, hoy: its.filter((i) => i.level === "hoy").length }, max: Math.max(0, ...its.map((i) => i.score ?? 0)) };
      })}
    />
  );
}
