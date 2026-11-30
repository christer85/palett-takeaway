import Link from "next/link";
import { FileCheck2, Plus } from "lucide-react";
import { getPrefs } from "@/lib/i18n/server";
import { getIkContext, getIkDashboard } from "@/lib/data/ik";
import { PageHeader } from "@/components/shell/PageHeader";
import { buttonClass } from "@/components/ui/Button";
import { IkSummary } from "@/components/ik/IkSummary";
import { LiveRefresh } from "@/components/ik/LiveRefresh";

export const metadata = { title: "Internkontroll" };

export default async function IkOverviewPage() {
  const { dict } = await getPrefs();
  const ctx = await getIkContext();
  const data = await getIkDashboard(ctx.locationId);
  return (
    <>
      <PageHeader
        crumbs={[dict.nav.internkontroll, dict.nav.ikOversikt]}
        status={<LiveRefresh locationId={ctx.locationId} showBadge />}
        actions={
          <div className="flex gap-2">
            {ctx.isManager && <Link href="/internkontroll/tilsyn" className={buttonClass("secondary")}><FileCheck2 className="size-4" /> Tilsynsmodus</Link>}
            <Link href="/internkontroll/avvik?ny=1" className={buttonClass("primary")}><Plus className="size-4" /> Nytt avvik</Link>
          </div>
        }
      />
      <div className="space-y-6 p-4 sm:p-6 lg:p-8">
        <IkSummary data={data} isManager={ctx.isManager} />
      </div>
    </>
  );
}
