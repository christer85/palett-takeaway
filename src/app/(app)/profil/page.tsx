import { getPrefs } from "@/lib/i18n/server";
import { getAccess } from "@/lib/locations";
import { createClient } from "@/lib/supabase/server";
import { ProfileView } from "./ProfileView";

export const metadata = { title: "Min profil" };

export default async function ProfilePage() {
  const { dict } = await getPrefs();
  const access = await getAccess();
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const [emp, auth] = await Promise.all([
    supabase
      .from("employees")
      .select("id, first_name, last_name, location_id, employee_departments (is_primary, department:departments (name))")
      .eq("user_id", access.userId!)
      .eq("is_active", true),
    supabase.auth.getUser(),
  ]);
  const providers = ((claims?.claims.app_metadata as { providers?: string[] } | undefined)?.providers ?? []).filter(Boolean);

  return (
    <ProfileView
      crumbs={[dict.shell.profile]}
      name={access.name}
      email={access.email}
      phone={access.phone}
      providers={providers}
      lastSignIn={auth.data.user?.last_sign_in_at ?? null}
      accessLabels={dict.shell.access}
      locations={access.locations.map((l) => ({ id: l.id, name: l.name, role: l.role }))}
      employees={(emp.data ?? []).map((e) => ({
        id: e.id,
        name: `${e.first_name} ${e.last_name}`.trim(),
        location: access.locations.find((l) => l.id === e.location_id)?.name ?? "",
        departments: (e.employee_departments ?? []).map((d) => d.department?.name).filter(Boolean) as string[],
      }))}
    />
  );
}
