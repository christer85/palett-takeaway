import { notFound } from "next/navigation";
import { getPrefs } from "@/lib/i18n/server";
import { getAccess } from "@/lib/locations";
import { createClient } from "@/lib/supabase/server";
import { AccessView } from "./AccessView";
import { isManagerRole } from "@/lib/roles";

export const metadata = { title: "Tilgang" };

export default async function AccessPage() {
  const { dict } = await getPrefs();
  const { current, userId } = await getAccess();
  if (!isManagerRole(current!.role)) notFound();
  const loc = current!.id;
  const supabase = await createClient();
  const [rows, employees] = await Promise.all([
    supabase.from("user_access").select("id, phone, email, role, user_id, created_at, user:users (name)").eq("location_id", loc).order("created_at"),
    supabase.from("employees").select("phone, email, first_name, last_name").eq("location_id", loc),
  ]);
  const emps = employees.data ?? [];
  const nameOf = (e: (typeof emps)[number]) => `${e.first_name} ${e.last_name ?? ""}`.trim();
  const byPhone = new Map(emps.filter((e) => e.phone).map((e) => [e.phone!.replace(/\D/g, ""), nameOf(e)]));
  const byEmail = new Map(emps.filter((e) => e.email).map((e) => [e.email!.toLowerCase(), nameOf(e)]));
  const empName = (r: { phone: string | null; email: string | null }) =>
    (r.email && byEmail.get(r.email.toLowerCase())) || (r.phone && byPhone.get(r.phone)) || null;

  const people = (rows.data ?? []).map((r) => ({
    id: r.id,
    phone: r.phone,
    email: r.email,
    role: r.role,
    active: !!r.user_id,
    me: r.user_id === userId,
    name: r.user?.name || empName(r),
    isEmployee: !!empName(r),
    created_at: r.created_at,
  }));

  return <AccessView crumbs={[dict.nav.innstillinger, dict.nav.tilgang]} people={people} canEdit={current!.role === "full"} roleLabels={dict.shell.access} />;
}
