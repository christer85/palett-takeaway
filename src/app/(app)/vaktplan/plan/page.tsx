import { getPrefs } from "@/lib/i18n/server";
import { getStaffContext, getWeek } from "@/lib/data/staff";
import { mondayOf } from "@/lib/period";
import { osloDateString } from "@/lib/format";
import { PlanBoard } from "./PlanBoard";

export const metadata = { title: "Vaktplan" };

export default async function PlanPage({ searchParams }: PageProps<"/vaktplan/plan">) {
  const sp = await searchParams;
  const ctx = await getStaffContext();
  const monday = typeof sp.uke === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.uke) ? mondayOf(sp.uke) : mondayOf(osloDateString());
  const dep = typeof sp.avdeling === "string" && ctx.managedDepartments.includes(sp.avdeling) ? sp.avdeling : ctx.managedDepartments.length === 1 ? ctx.managedDepartments[0] : null;
  const grouping = sp.visning === "groups" || sp.visning === "roles" ? sp.visning : "employees";
  const week = await getWeek(ctx.locationId, monday);
  const { dict } = await getPrefs();
  return <PlanBoard ctx={ctx} week={week} monday={monday} departmentId={dep} grouping={grouping} crumbs={[dict.nav.vaktplan, dict.nav.plan]} />;
}
