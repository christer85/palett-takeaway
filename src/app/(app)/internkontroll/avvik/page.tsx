import { getPrefs } from "@/lib/i18n/server";
import { getDeviations, getIkContext } from "@/lib/data/ik";
import { DeviationsView } from "./DeviationsView";
import { LiveRefresh } from "@/components/ik/LiveRefresh";

export const metadata = { title: "Avvik" };

export default async function DeviationsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { dict } = await getPrefs();
  const sp = await searchParams;
  const ctx = await getIkContext();
  const deviations = await getDeviations(ctx.locationId);
  return (
    <>
    <LiveRefresh locationId={ctx.locationId} tables={["ik_deviations"]} />
    <DeviationsView
      crumbs={[dict.nav.internkontroll, dict.nav.avvik]}
      ctx={{ isManager: ctx.isManager, employees: ctx.employees, myEmployeeId: ctx.myEmployeeId, userId: ctx.userId, isKitchen: ctx.isKitchen, staff: ctx.staff }}
      deviations={deviations}
      openId={typeof sp.id === "string" ? sp.id : null}
      startNew={sp.ny === "1"}
    />
    </>
  );
}
