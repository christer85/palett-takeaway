import { notFound } from "next/navigation";
import { getPrefs } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { getIkContext, userNames } from "@/lib/data/ik";
import { RiskDetailView } from "./RiskDetailView";

export const metadata = { title: "Risikoanalyse" };

export default async function RiskDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { dict } = await getPrefs();
  const ctx = await getIkContext();
  const supabase = await createClient();
  const { data: a } = await supabase.from("ik_risk_assessments").select("*").eq("id", id).eq("location_id", ctx.locationId).is("deleted_at", null).maybeSingle();
  if (!a) notFound();
  const { data: items } = await supabase
    .from("ik_risk_items")
    .select("id, hazard, consequence_text, existing_measures, probability, consequence, score, level, sort_order, ik_risk_actions (id, description, responsible_id, due_date, done_at, deleted_at)")
    .eq("assessment_id", id)
    .is("deleted_at", null)
    .order("score", { ascending: false })
    .order("sort_order");
  const names = await userNames([a.approved_by, a.created_by]);
  const { data: files } = await supabase.from("ik_attachments").select("id, path, file_name, mime_type").eq("entity", "risiko").eq("entity_id", id).is("deleted_at", null).order("created_at");
  const signed = files?.length ? (await supabase.storage.from("ik-files").createSignedUrls(files.map((f) => f.path), 3600)).data ?? [] : [];
  return (
    <RiskDetailView
      crumbs={[dict.nav.internkontroll, dict.nav.risiko, a.title]}
      isManager={ctx.isManager}
      locationId={ctx.locationId}
      files={(files ?? []).map((f) => ({ id: f.id, file_name: f.file_name, mime_type: f.mime_type, url: signed.find((x) => x.path === f.path)?.signedUrl ?? null }))}
      employees={ctx.employees}
      assessment={a}
      approvedBy={a.approved_by ? names[a.approved_by] ?? null : null}
      items={(items ?? []).map((i) => ({ ...i, score: i.score ?? i.probability * i.consequence, level: i.level ?? "lav", actions: (i.ik_risk_actions ?? []).filter((x) => !x.deleted_at) }))}
    />
  );
}
