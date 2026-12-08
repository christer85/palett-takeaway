import { getPrefs } from "@/lib/i18n/server";
import { getAccess } from "@/lib/locations";
import { createClient } from "@/lib/supabase/server";
import { RewardsView } from "./RewardsView";
import { isManagerRole } from "@/lib/roles";

export const metadata = { title: "Bonus" };

export default async function RewardsPage() {
  const { dict } = await getPrefs();
  const { current } = await getAccess();
  const supabase = await createClient();
  const [program, balances, settings] = await Promise.all([
    supabase.from("rewards_programs").select("is_active, earn_rate_bp, min_redeem_ore, max_redeem_pct_bp, expires_after_days, applies_to_channels").eq("location_id", current!.id).maybeSingle(),
    supabase.from("customers").select("reward_balance_ore").eq("location_id", current!.id).gt("reward_balance_ore", 0).range(0, 9999),
    supabase.from("settings").select("online_payment_status").eq("location_id", current!.id).maybeSingle(),
  ]);
  const rows = balances.data ?? [];
  return (
    <RewardsView
      crumbs={[dict.nav.gjester, dict.nav.bonus]}
      canEdit={isManagerRole(current!.role)}
      program={
        program.data ?? { is_active: false, earn_rate_bp: 500, min_redeem_ore: 5000, max_redeem_pct_bp: 5000, expires_after_days: 365, applies_to_channels: ["web", "pos"] }
      }
      stats={{ members: rows.length, outstanding: rows.reduce((s, r) => s + r.reward_balance_ore, 0) }}
      paymentConnected={settings.data?.online_payment_status === "connected"}
    />
  );
}
