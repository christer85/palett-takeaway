import { getPrefs } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { getIkContext, userNames } from "@/lib/data/ik";
import { IkMatView } from "./IkMatView";
import { LiveRefresh } from "@/components/ik/LiveRefresh";
import { addDays, osloDateString } from "@/lib/format";
import { toUtc } from "@/lib/period";

export const metadata = { title: "IK-Mat" };

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function IkMatPage({ searchParams }: { searchParams: SP }) {
  const { dict } = await getPrefs();
  const sp = await searchParams;
  const ctx = await getIkContext();
  const loc = ctx.locationId;
  const supabase = await createClient();
  const today = osloDateString();
  const since14 = toUtc(addDays(today, -13));
  const since30 = toUtc(addDays(today, -29));

  const [units, temps, receipts, lists, cleaning] = await Promise.all([
    supabase.from("ik_cold_units").select("id, name, kind, min_c, max_c, placement, is_active, sort_order, qr_token").eq("location_id", loc).is("deleted_at", null).order("sort_order").order("name"),
    supabase.from("ik_temperature_logs").select("id, unit_id, value_c, measured_at, comment, deviation_id, created_by").eq("location_id", loc).is("deleted_at", null).gte("measured_at", since14).order("measured_at", { ascending: false }).limit(1000),
    supabase.from("ik_goods_receipts").select("id, received_at, supplier, items, temperature_c, packaging_ok, dates_ok, labelling_ok, accepted, comment, deviation_id, created_by").eq("location_id", loc).is("deleted_at", null).gte("received_at", since30).order("received_at", { ascending: false }).limit(500),
    supabase.from("ik_cleaning_checklists").select("id, name, area, frequency, items, is_active, sort_order, timing").eq("location_id", loc).is("deleted_at", null).order("sort_order").order("name"),
    supabase.from("ik_cleaning_logs").select("id, checklist_id, done_at, items_done, comment, created_by").eq("location_id", loc).is("deleted_at", null).gte("done_at", since30).order("done_at", { ascending: false }).limit(1000),
  ]);
  const suppliers = await supabase.from("ik_goods_receipts").select("supplier").eq("location_id", loc).order("received_at", { ascending: false }).limit(300);

  const names = await userNames([
    ...(temps.data ?? []).map((t) => t.created_by),
    ...(receipts.data ?? []).map((r) => r.created_by),
    ...(cleaning.data ?? []).map((c) => c.created_by),
  ]);

  const tab = sp.fane === "varemottak" || sp.fane === "renhold" ? sp.fane : "temperatur";
  return (
    <>
    <LiveRefresh locationId={loc} tables={["ik_temperature_logs"]} />
    <IkMatView
      crumbs={[dict.nav.internkontroll, dict.nav.ikMat]}
      isManager={ctx.isManager}
      tab={tab}
      openUnit={typeof sp.enhet === "string" ? sp.enhet : null}
      units={units.data ?? []}
      temps={temps.data ?? []}
      receipts={receipts.data ?? []}
      checklists={(lists.data ?? []).map((l) => ({ ...l, items: (l.items as string[]) ?? [], timing: (l.timing as "apning" | "stenging" | null) ?? null }))}
      cleaning={(cleaning.data ?? []).map((c) => ({ ...c, items_done: (c.items_done as string[]) ?? [] }))}
      suppliers={[...new Set((suppliers.data ?? []).map((s) => s.supplier))].slice(0, 30)}
      names={names}
    />
    </>
  );
}
