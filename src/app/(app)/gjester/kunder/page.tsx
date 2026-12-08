import { getPrefs } from "@/lib/i18n/server";
import { getAccess } from "@/lib/locations";
import { createClient } from "@/lib/supabase/server";
import { CustomersView } from "./CustomersView";
import { isManagerRole } from "@/lib/roles";

export const metadata = { title: "Kunder" };

export default async function CustomersPage() {
  const { dict } = await getPrefs();
  const { current } = await getAccess();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("customer_list", { loc: current!.id });
  if (error) throw new Error(`Kunne ikke hente kunder: ${error.message}`);
  return <CustomersView crumbs={[dict.nav.gjester, dict.nav.kunder]} customers={data ?? []} canEdit={isManagerRole(current!.role)} />;
}
