import "server-only";
import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type InviteResult = { sent: boolean; message: string };

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "backoffice.palett.no";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/**
 * Sender invitasjon på e-post. Finnes brukeren fra før, sendes i stedet en lenke for å lage
 * (nytt) passord. Selve lenken bygges i e-postmalene i Supabase (token_hash → /auth/callback).
 */
export async function inviteByEmail(email: string): Promise<InviteResult> {
  const admin = createAdminClient();
  if (!admin) {
    return { sent: false, message: "Invitasjonen ble ikke sendt fordi SUPABASE_SECRET_KEY mangler i Vercel." };
  }
  const redirectTo = `${await origin()}/auth/callback?neste=${encodeURIComponent("/sett-passord")}`;
  const { error } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo });
  if (!error) return { sent: true, message: `Invitasjon er sendt til ${email}.` };

  const already = error.status === 422 || /already been registered|already registered|exists/i.test(error.message);
  if (already) {
    // Brukeren finnes: send lenke for å lage passord (virker også om de aldri fullførte invitasjonen)
    const supabase = await createClient();
    const { error: e2 } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${await origin()}/auth/callback?neste=${encodeURIComponent("/sett-passord?nytt=1")}`,
    });
    if (!e2) return { sent: true, message: `${email} har allerede bruker. Vi har sendt en lenke for å lage passord.` };
    if (e2.status === 429) return { sent: false, message: "For mange e-poster på kort tid. Prøv igjen om litt." };
    return { sent: false, message: "Kunne ikke sende e-post. Prøv igjen om litt." };
  }
  if (error.status === 429) return { sent: false, message: "For mange e-poster på kort tid. Prøv igjen om litt." };
  return { sent: false, message: "Kunne ikke sende invitasjonen. Prøv igjen om litt." };
}
