"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/locations";

export type PaymentInput = {
  pay_in_store: boolean;
  pay_online: boolean;
  pay_invoice: boolean;
  invoice_reminder_enabled: boolean;
  invoice_reminder_days: number;
};

export async function savePayment(input: PaymentInput): Promise<{ ok: boolean; message: string }> {
  const { current } = await getAccess();
  if (!current || current.role !== "full") return { ok: false, message: "Bare brukere med full tilgang kan endre betaling." };
  if (!Number.isInteger(input.invoice_reminder_days) || input.invoice_reminder_days < 1 || input.invoice_reminder_days > 90)
    return { ok: false, message: "Purring må sendes etter 1–90 dager." };

  const supabase = await createClient();
  const { data: s } = await supabase.from("settings").select("online_payment_status").eq("location_id", current.id).maybeSingle();
  if (input.pay_online && s?.online_payment_status !== "connected")
    return { ok: false, message: "Nettbetaling kan ikke slås på før den er tilkoblet." };
  if (!input.pay_in_store && !input.pay_online && !input.pay_invoice) return { ok: false, message: "Minst én betalingsmåte må være på." };

  const { error } = await supabase.from("settings").upsert({ location_id: current.id, ...input });
  if (error) return { ok: false, message: "Kunne ikke lagre." };
  revalidatePath("/", "layout");
  return { ok: true, message: "Betalingsinnstillingene er lagret." };
}
