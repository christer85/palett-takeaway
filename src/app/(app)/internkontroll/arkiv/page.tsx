import { notFound } from "next/navigation";
import { getPrefs } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { getIkContext, userNames } from "@/lib/data/ik";
import { ARCHIVE_TABLES, type ArchiveTable } from "./tables";
import { ArchiveView } from "./ArchiveView";

export const metadata = { title: "Arkiv" };

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function ArchivePage({ searchParams }: { searchParams: SP }) {
  const ctx = await getIkContext();
  if (!ctx.isManager) notFound();
  const { dict } = await getPrefs();
  const sp = await searchParams;
  const supabase = await createClient();
  const tab = sp.fane === "historikk" && ctx.isAdmin ? "historikk" : "slettet";

  const tables = Object.keys(ARCHIVE_TABLES) as ArchiveTable[];
  const deleted = await Promise.all(
    tables.map(async (t) => {
      const { data } = await supabase.from(t).select("*").eq("location_id", ctx.locationId).not("deleted_at", "is", null).order("deleted_at", { ascending: false }).limit(100);
      return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
        table: t,
        id: r.id as string,
        title: String(r[ARCHIVE_TABLES[t].title] ?? ""),
        deleted_at: r.deleted_at as string,
      }));
    }),
  );

  let audit: { id: number; table_name: string; row_id: string; action: string; old_data: unknown; new_data: unknown; changed_by: string | null; changed_at: string }[] = [];
  if (tab === "historikk") {
    let q = supabase.from("ik_audit_log").select("id, table_name, row_id, action, old_data, new_data, changed_by, changed_at").eq("location_id", ctx.locationId).order("changed_at", { ascending: false }).limit(300);
    if (typeof sp.tabell === "string" && sp.tabell) q = q.eq("table_name", sp.tabell);
    if (typeof sp.fra === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.fra)) q = q.gte("changed_at", `${sp.fra}T00:00:00Z`);
    const { data } = await q;
    audit = data ?? [];
  }
  const names = await userNames(audit.map((a) => a.changed_by));

  return (
    <ArchiveView
      crumbs={[dict.nav.internkontroll, dict.nav.arkiv]}
      isAdmin={ctx.isAdmin}
      tab={tab}
      deleted={deleted.flat().sort((a, b) => b.deleted_at.localeCompare(a.deleted_at))}
      audit={audit}
      names={names}
      filter={{ tabell: typeof sp.tabell === "string" ? sp.tabell : "", fra: typeof sp.fra === "string" ? sp.fra : "" }}
    />
  );
}
