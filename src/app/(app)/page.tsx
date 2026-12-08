import { getPrefs } from "@/lib/i18n/server";
import { getAccess } from "@/lib/locations";
import { getStore, getTodayFigures } from "@/lib/data/store";
import { getSetupItems } from "@/lib/setup";
import { formatDayLong, isoWeek } from "@/lib/format";
import { PageHeader } from "@/components/shell/PageHeader";
import { OpenStatusBadge } from "@/components/home/OpenStatusBadge";
import { SetupCard } from "@/components/home/SetupCard";
import { KeyFigures } from "@/components/home/KeyFigures";
import { HoursCard } from "@/components/home/HoursCard";
import { IkSummary } from "@/components/ik/IkSummary";
import { LiveRefresh } from "@/components/ik/LiveRefresh";
import { getIkDashboard } from "@/lib/data/ik";
import { CardTitle } from "@/components/ui/Card";
import { isManagerRole } from "@/lib/roles";

export default async function HomePage() {
  const { dict, lang } = await getPrefs();
  const { current } = await getAccess();
  const store = await getStore(current!.id);
  const items = getSetupItems(store, lang);
  const setupDone = items.every((i) => i.state === "done");
  const isEmployee = !isManagerRole(current!.role);
  const [figures, ik] = await Promise.all([
    setupDone && !isEmployee ? getTodayFigures(current!.id) : Promise.resolve(null),
    getIkDashboard(current!.id).catch(() => null),
  ]);

  const now = new Date();
  const nb = lang === "nb";

  return (
    <>
      <PageHeader crumbs={[dict.nav.hjem]} status={<OpenStatusBadge hours={store.hours} lang={lang} />} />
      <div className="space-y-6 p-4 sm:p-6 lg:p-8">
        <div>
          <p className="text-sm text-muted first-letter:uppercase">
            {formatDayLong(now, lang)} · {nb ? "uke" : "week"} {isoWeek(now)}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">{store.location.name}</h1>
        </div>

        {figures && <KeyFigures figures={figures} lang={lang} />}

        {ik && (
          <section className="space-y-3">
            <div className="flex items-center gap-3"><CardTitle>{dict.nav.internkontroll}</CardTitle><LiveRefresh locationId={current!.id} showBadge /></div>
            <IkSummary data={ik} isManager={isManagerRole(current!.role)} compact />
          </section>
        )}

        {setupDone || isEmployee ? (
          <div className="max-w-md">
            <HoursCard hours={store.hours} lang={lang} />
          </div>
        ) : (
          <div className="grid items-start gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <SetupCard items={items} lang={lang} canEdit={isManagerRole(current!.role)} />
            </div>
            <HoursCard hours={store.hours} lang={lang} />
          </div>
        )}
      </div>
    </>
  );
}
