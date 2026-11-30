import { redirect } from "next/navigation";
import { ShieldOff } from "lucide-react";
import { getAccess } from "@/lib/locations";
import { createClient } from "@/lib/supabase/server";
import { getPrefs } from "@/lib/i18n/server";
import { formatPhone } from "@/lib/format";
import { ShellProvider } from "@/components/shell/ShellProvider";
import { Sidebar } from "@/components/shell/Sidebar";
import { Dialogs } from "@/components/shell/Dialogs";
import { Toaster } from "@/components/ui/Toast";
import { EmptyState } from "@/components/ui/EmptyState";
import { buttonClass } from "@/components/ui/Button";
import { signOut } from "@/app/actions";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const access = await getAccess();
  if (!access.userId) redirect("/logg-inn");

  const { lang, theme, sidebarCollapsed } = await getPrefs();

  // Innlogget, men uten tilgang til noe sted
  if (!access.current) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-shell p-4">
        <div className="w-full max-w-md rounded-[28px] bg-surface p-2">
          <div className="rounded-[22px] border border-line bg-card">
            <EmptyState
              icon={ShieldOff}
              title={lang === "nb" ? "Du har ikke tilgang ennå" : "You don't have access yet"}
              text={
                lang === "nb"
                  ? `Be en med full tilgang om å gi ${access.email || formatPhone(access.phone)} tilgang til et sted.`
                  : `Ask someone with full access to give ${access.email || formatPhone(access.phone)} access to a location.`
              }
              action={
                <form action={signOut}>
                  <button type="submit" className={buttonClass("secondary")}>
                    {lang === "nb" ? "Logg ut" : "Sign out"}
                  </button>
                </form>
              }
            />
          </div>
        </div>
      </div>
    );
  }

  // Passord er påkrevd: etter første innlogging med kode må brukeren lage et (gjelder e-postbrukere)
  if (access.email) {
    const supabase = await createClient();
    const { data: hasPassword } = await supabase.rpc("has_password");
    if (hasPassword === false) redirect("/sett-passord");
  }

  return (
    <ShellProvider
      initialTheme={theme}
      initialLang={lang}
      initialCollapsed={sidebarCollapsed}
      locations={access.locations}
      initialLocationId={access.current.id}
      user={{ id: access.userId, phone: access.phone, email: access.email, name: access.name }}
    >
      <div className="flex min-h-dvh bg-shell">
        <Sidebar />
        <div className="min-w-0 flex-1 lg:py-2 lg:pr-2">
          <main className="flex min-h-dvh flex-col bg-surface lg:min-h-[calc(100dvh-16px)] lg:rounded-[28px]">
            {children}
          </main>
        </div>
      </div>
      <Dialogs />
      <Toaster />
    </ShellProvider>
  );
}
