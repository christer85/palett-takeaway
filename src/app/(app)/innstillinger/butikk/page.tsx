import { getPrefs } from "@/lib/i18n/server";
import { getAccess } from "@/lib/locations";
import { getStore } from "@/lib/data/store";
import { PageHeader } from "@/components/shell/PageHeader";
import { OpenStatusBadge } from "@/components/home/OpenStatusBadge";
import { StoreForm } from "./StoreForm";
import { HoursForm } from "./HoursForm";
import { LogoCard } from "./LogoCard";
import { isManagerRole } from "@/lib/roles";

export const metadata = { title: "Butikk" };

export default async function StoreSettingsPage() {
  const { dict, lang } = await getPrefs();
  const { current } = await getAccess();
  const store = await getStore(current!.id);
  const isFull = current!.role === "full";

  return (
    <>
      <PageHeader
        crumbs={[dict.nav.innstillinger, dict.nav.butikk]}
        actions={<OpenStatusBadge hours={store.hours} lang={lang} />}
      />
      <div className="mx-auto w-full max-w-4xl space-y-6 p-4 sm:p-6 lg:p-8">
        <StoreForm
          canEdit={isFull}
          lang={lang}
          values={{ ...store.location, company_name: store.settings.company_name, org_number: store.settings.org_number }}
        />
        <LogoCard locationId={current!.id} logoUrl={store.location.logo_url} canEdit={isFull} lang={lang} />
        {/* key: skjemaet nullstilles når lagrede åpningstider endres */}
        <HoursForm key={JSON.stringify(store.hours)} hours={store.hours} canEdit={isManagerRole(current!.role)} lang={lang} />
      </div>
    </>
  );
}
