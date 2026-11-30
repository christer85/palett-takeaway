import Link from "next/link";
import { Plus } from "lucide-react";
import { getPrefs } from "@/lib/i18n/server";
import { getIkContext, getIkDashboard } from "@/lib/data/ik";
import { PageHeader } from "@/components/shell/PageHeader";
import { buttonClass } from "@/components/ui/Button";
import { IkSummary } from "@/components/ik/IkSummary";

export const metadata = { title: "Internkontroll" };

export default async function IkOverviewPage() {
  const { dict } = await getPrefs();
  const ctx = await getIkContext();
  const data = await getIkDashboard(ctx.locationId);
  return (
    <>
      <PageHeader
        crumbs={[dict.nav.internkontroll, dict.nav.ikOversikt]}
        actions={<Link href="/internkontroll/avvik?ny=1" className={buttonClass("primary")}><Plus className="size-4" /> Nytt avvik</Link>}
      />
      <div className="space-y-6 p-4 sm:p-6 lg:p-8">
        <IkSummary data={data} isManager={ctx.isManager} />
      </div>
    </>
  );
}
