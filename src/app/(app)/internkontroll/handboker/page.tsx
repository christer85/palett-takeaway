import { getPrefs } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { getIkContext } from "@/lib/data/ik";
import { HandbookListView } from "./HandbookListView";

export const metadata = { title: "Håndbøker" };

export default async function HandbooksPage() {
  const { dict } = await getPrefs();
  const ctx = await getIkContext();
  const supabase = await createClient();
  const [books, versions, acks, users] = await Promise.all([
    supabase.from("ik_handbooks").select("id, title, category, current_version_id, sort_order").eq("location_id", ctx.locationId).is("deleted_at", null).order("sort_order").order("title"),
    supabase.from("ik_handbook_versions").select("id, handbook_id, version_no, published_at, requires_ack").eq("location_id", ctx.locationId).is("deleted_at", null),
    supabase.from("ik_handbook_acks").select("version_id, user_id").eq("location_id", ctx.locationId),
    ctx.isManager ? supabase.from("user_access").select("user_id").eq("location_id", ctx.locationId).not("user_id", "is", null) : Promise.resolve({ data: [] as { user_id: string | null }[] }),
  ]);
  const userCount = (users.data ?? []).length;
  return (
    <HandbookListView
      crumbs={[dict.nav.internkontroll, dict.nav.handboker]}
      isManager={ctx.isManager}
      books={(books.data ?? []).map((b) => {
        const cur = (versions.data ?? []).find((v) => v.id === b.current_version_id) ?? null;
        const hasDraft = (versions.data ?? []).some((v) => v.handbook_id === b.id && !v.published_at);
        const ackedByMe = !!cur && (acks.data ?? []).some((a) => a.version_id === cur.id && a.user_id === ctx.userId);
        const ackCount = cur ? (acks.data ?? []).filter((a) => a.version_id === cur.id).length : 0;
        return { id: b.id, title: b.title, category: b.category, current: cur, hasDraft, ackedByMe, ackCount, userCount };
      })}
    />
  );
}
