import "server-only";
import * as webpush from "web-push";
import { createClient } from "@/lib/supabase/server";

/**
 * Sender Web Push til ansatte (via deres registrerte nettlesere/telefoner).
 * Krever VAPID-nøkler i miljøvariablene; uten dem gjør funksjonen ingenting.
 */
export async function notifyEmployees(employeeIds: string[], message: { title: string; body: string; url?: string }) {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv || employeeIds.length === 0) return 0;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT ?? "mailto:hei@palett.no", pub, priv);

  const supabase = await createClient();
  const { data } = await supabase.rpc("push_targets", { employee_ids: [...new Set(employeeIds)] });
  let sent = 0;
  await Promise.all(
    (data ?? []).map(async (t) => {
      try {
        await webpush.sendNotification({ endpoint: t.endpoint, keys: { p256dh: t.p256dh, auth: t.auth } }, JSON.stringify(message), { TTL: 3600 });
        sent++;
      } catch {
        // Utløpte abonnement ignoreres; den ansatte kan slå på varsler på nytt
      }
    }),
  );
  return sent;
}
