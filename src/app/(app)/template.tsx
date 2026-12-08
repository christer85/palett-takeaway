import { headers } from "next/headers";
import { ShieldOff } from "lucide-react";
import { getAccess } from "@/lib/locations";
import { getPrefs } from "@/lib/i18n/server";
import { redirect } from "next/navigation";
import { canOpen, KITCHEN_HOME } from "@/lib/nav";
import { PageHeader } from "@/components/shell/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";

/**
 * Kjøres ved hver sidevisning (også ved navigering i appen, i motsetning til layout).
 * Sperrer sider rollen ikke har tilgang til – ikke bare skjuler dem i menyen.
 */
export default async function AppTemplate({ children }: { children: React.ReactNode }) {
  const { current } = await getAccess();
  if (!current) return children;
  const pathname = (await headers()).get("x-pathname") ?? "/";
  if (canOpen(pathname, current.role)) return children;
  // Felles kjøkkenbruker sendes alltid til IK-Mat
  if (current.role === "kitchen") redirect(KITCHEN_HOME);
  const { lang } = await getPrefs();
  const nb = lang === "nb";
  return (
    <>
      <PageHeader crumbs={[nb ? "Ingen tilgang" : "No access"]} />
      <div className="p-4 sm:p-6 lg:p-8">
        <EmptyState
          icon={ShieldOff}
          title={nb ? "Denne siden er for ledere" : "This page is for managers"}
          text={nb ? "Du har ikke tilgang til denne siden. Spør en leder hvis du trenger noe herfra." : "You don't have access to this page. Ask a manager if you need something from here."}
        />
      </div>
    </>
  );
}
