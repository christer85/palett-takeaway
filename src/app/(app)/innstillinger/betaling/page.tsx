import { getPrefs } from "@/lib/i18n/server";
import { getAccess } from "@/lib/locations";
import { createClient } from "@/lib/supabase/server";
import { PaymentView } from "./PaymentView";
import { isManagerRole } from "@/lib/roles";

export const metadata = { title: "Betaling" };

export default async function PaymentPage() {
  const { dict } = await getPrefs();
  const { current } = await getAccess();
  const supabase = await createClient();
  const [settings, tills, unpaid] = await Promise.all([
    supabase
      .from("settings")
      .select("pay_in_store, pay_online, pay_invoice, invoice_reminder_enabled, invoice_reminder_days, online_payment_status")
      .eq("location_id", current!.id)
      .maybeSingle(),
    supabase.from("tills").select("id, name, status").eq("location_id", current!.id).order("name"),
    supabase.from("orders").select("total_ore").eq("location_id", current!.id).eq("channel", "invoice").eq("payment_status", "unpaid").neq("status", "cancelled").range(0, 4999),
  ]);
  const s = settings.data ?? {
    pay_in_store: true,
    pay_online: false,
    pay_invoice: false,
    invoice_reminder_enabled: true,
    invoice_reminder_days: 14,
    online_payment_status: "not_connected",
  };
  const rows = unpaid.data ?? [];
  return (
    <PaymentView
      crumbs={[dict.nav.innstillinger, dict.nav.betaling]}
      canEdit={current!.role === "full"}
      canRequest={isManagerRole(current!.role)}
      settings={s}
      tills={tills.data ?? []}
      unpaid={{ count: rows.length, total: rows.reduce((a, r) => a + r.total_ore, 0) }}
    />
  );
}
