import { notFound } from "next/navigation";
import { getPrefs } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { getIkContext, userNames } from "@/lib/data/ik";
import { HandbookView } from "./HandbookView";

export const metadata = { title: "Håndbok" };

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function HandbookPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const { id } = await params;
  const sp = await searchParams;
  const { dict } = await getPrefs();
  const ctx = await getIkContext();
  const supabase = await createClient();
  const { data: book } = await supabase.from("ik_handbooks").select("id, title, category, current_version_id").eq("id", id).eq("location_id", ctx.locationId).is("deleted_at", null).maybeSingle();
  if (!book) notFound();
  const { data: versions } = await supabase
    .from("ik_handbook_versions")
    .select("id, version_no, content, change_note, requires_ack, published_at, published_by, created_at")
    .eq("handbook_id", id)
    .is("deleted_at", null)
    .order("version_no", { ascending: false });
  const current = (versions ?? []).find((v) => v.id === book.current_version_id) ?? null;
  const draft = ctx.isManager ? (versions ?? []).find((v) => !v.published_at) ?? null : null;

  const { data: acks } = current
    ? await supabase.from("ik_handbook_acks").select("user_id, acknowledged_at").eq("version_id", current.id)
    : { data: [] as { user_id: string; acknowledged_at: string }[] };
  const { data: users } = ctx.isManager
    ? await supabase.from("user_access").select("user_id").eq("location_id", ctx.locationId).not("user_id", "is", null).neq("role", "kitchen")
    : { data: [] as { user_id: string | null }[] };
  const people = [...new Set((users ?? []).map((u) => u.user_id!).filter(Boolean))];
  const names = await userNames([...people, ...(versions ?? []).map((v) => v.published_by)]);

  return (
    <HandbookView
      crumbs={[dict.nav.internkontroll, dict.nav.handboker, book.title]}
      isManager={ctx.isManager}
      book={book}
      current={current}
      draft={draft}
      history={(versions ?? []).filter((v) => v.published_at).map((v) => ({ id: v.id, version_no: v.version_no, published_at: v.published_at!, by: names[v.published_by ?? ""] ?? null, change_note: v.change_note }))}
      isKitchen={ctx.isKitchen}
      ackedByMe={!!(acks ?? []).find((a) => a.user_id === ctx.userId)}
      ackList={people.map((u) => ({ user_id: u, name: names[u] ?? "Ukjent", at: (acks ?? []).find((a) => a.user_id === u)?.acknowledged_at ?? null }))}
      startEditing={sp.rediger === "1"}
    />
  );
}
