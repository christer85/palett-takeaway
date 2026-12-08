"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/locations";
import type { SalesChannel } from "@/lib/orders";
import { isManagerRole } from "@/lib/roles";

export type Result = { ok: boolean; message: string };
const deny: Result = { ok: false, message: "Du har ikke tilgang til å endre dette." };

async function leader() {
  const { current } = await getAccess();
  return current && isManagerRole(current.role) ? current : null;
}

// Kunder -------------------------------------------------------------------

export async function getCustomerOrders(customerId: string) {
  const { current } = await getAccess();
  if (!current) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("orders")
    .select("id, order_number, channel, delivery_type, status, total_ore, created_at")
    .eq("location_id", current.id)
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false })
    .limit(25);
  return data ?? [];
}

export type CustomerInput = { id: string; name: string; email: string; note: string; marketing_consent: boolean };

export async function saveCustomer(input: CustomerInput): Promise<Result> {
  const loc = await leader();
  if (!loc) return deny;
  const name = input.name.trim();
  const email = input.email.trim();
  if (name.length > 80) return { ok: false, message: "Navnet kan ha maks 80 tegn." };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, message: "Skriv inn en gyldig e-postadresse." };
  if (input.note.length > 1000) return { ok: false, message: "Notatet kan ha maks 1000 tegn." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("customers")
    .update({ name: name || null, email: email || null, note: input.note.trim() || null, marketing_consent: input.marketing_consent })
    .eq("id", input.id)
    .eq("location_id", loc.id);
  if (error) return { ok: false, message: "Kunne ikke lagre kunden." };
  revalidatePath("/gjester/kunder");
  return { ok: true, message: "Kunden er lagret." };
}

export async function forgetCustomer(id: string): Promise<Result> {
  if (!(await leader())) return deny;
  const supabase = await createClient();
  const { error } = await supabase.rpc("forget_customer", { p_customer: id });
  if (error) return { ok: false, message: "Kunne ikke slette kunden." };
  revalidatePath("/gjester/kunder");
  return { ok: true, message: "Kunden er slettet, og navn og telefon er fjernet fra ordrene." };
}

// Bonus --------------------------------------------------------------------

export type RewardsInput = {
  is_active: boolean;
  earn_rate_bp: number;
  min_redeem_ore: number;
  max_redeem_pct_bp: number;
  expires_after_days: number | null;
  applies_to_channels: SalesChannel[];
};

export async function saveRewards(input: RewardsInput): Promise<Result> {
  const loc = await leader();
  if (!loc) return deny;
  if (input.earn_rate_bp < 0 || input.earn_rate_bp > 3000) return { ok: false, message: "Opptjening må være mellom 0 og 30 %." };
  if (input.max_redeem_pct_bp < 0 || input.max_redeem_pct_bp > 10000) return { ok: false, message: "Maks innløsning må være mellom 0 og 100 %." };
  if (input.min_redeem_ore < 0) return { ok: false, message: "Minstebeløpet kan ikke være negativt." };
  if (input.expires_after_days !== null && (input.expires_after_days < 1 || input.expires_after_days > 3650))
    return { ok: false, message: "Utløp må være mellom 1 og 3650 dager." };
  if (input.is_active && input.applies_to_channels.length === 0) return { ok: false, message: "Velg minst én kanal." };

  const supabase = await createClient();
  const { error } = await supabase.from("rewards_programs").upsert({ location_id: loc.id, ...input }, { onConflict: "location_id" });
  if (error) return { ok: false, message: "Kunne ikke lagre bonusprogrammet." };
  revalidatePath("/gjester/bonus");
  return { ok: true, message: input.is_active ? "Bonusprogrammet er lagret og slått på." : "Bonusprogrammet er lagret." };
}

// Rabatter -----------------------------------------------------------------

export type DiscountInput = {
  id?: string;
  name: string;
  kind: "amount" | "percent";
  value: number; // øre eller basispunkter
  code: string;
  valid_from: string | null; // ISO
  valid_to: string | null;
  is_active: boolean;
  usage_limit: number | null;
  channels: SalesChannel[];
  min_order_ore: number;
};

export async function saveDiscount(input: DiscountInput): Promise<Result> {
  const loc = await leader();
  if (!loc) return deny;
  const name = input.name.trim();
  const code = input.code.trim().toUpperCase();
  if (!name) return { ok: false, message: "Gi rabatten et navn." };
  if (name.length > 60) return { ok: false, message: "Navnet kan ha maks 60 tegn." };
  if (!(input.value > 0)) return { ok: false, message: "Rabatten må være større enn 0." };
  if (input.kind === "percent" && input.value > 10000) return { ok: false, message: "Prosent kan ikke være over 100." };
  if (code && !/^[A-Z0-9_-]{3,20}$/.test(code)) return { ok: false, message: "Koden må ha 3–20 tegn: bokstaver, tall, - eller _." };
  if (input.valid_from && input.valid_to && input.valid_to <= input.valid_from) return { ok: false, message: "Sluttdato må være etter startdato." };
  if (input.usage_limit !== null && input.usage_limit < 1) return { ok: false, message: "Maks antall bruk må være minst 1." };
  if (input.channels.length === 0) return { ok: false, message: "Velg minst én kanal." };

  const row = {
    location_id: loc.id,
    name,
    kind: input.kind,
    value: Math.round(input.value),
    code: code || null,
    valid_from: input.valid_from,
    valid_to: input.valid_to,
    is_active: input.is_active,
    usage_limit: input.usage_limit,
    channels: input.channels,
    min_order_ore: Math.max(0, Math.round(input.min_order_ore)),
  };
  const supabase = await createClient();
  const { error } = input.id
    ? await supabase.from("discounts").update(row).eq("id", input.id).eq("location_id", loc.id)
    : await supabase.from("discounts").insert(row);
  if (error) {
    if (error.code === "23505") return { ok: false, message: `Koden ${code} er allerede i bruk.` };
    return { ok: false, message: "Kunne ikke lagre rabatten." };
  }
  revalidatePath("/gjester/rabatter");
  return { ok: true, message: input.id ? "Rabatten er lagret." : "Rabatten er opprettet." };
}

export async function setDiscountActive(id: string, active: boolean): Promise<Result> {
  const loc = await leader();
  if (!loc) return deny;
  const supabase = await createClient();
  const { error } = await supabase.from("discounts").update({ is_active: active }).eq("id", id).eq("location_id", loc.id);
  if (error) return { ok: false, message: "Kunne ikke endre rabatten." };
  revalidatePath("/gjester/rabatter");
  return { ok: true, message: active ? "Rabatten er slått på." : "Rabatten er slått av." };
}

export async function deleteDiscount(id: string): Promise<Result> {
  const loc = await leader();
  if (!loc) return deny;
  const supabase = await createClient();
  const { error } = await supabase.from("discounts").delete().eq("id", id).eq("location_id", loc.id);
  if (error) return { ok: false, message: "Kunne ikke slette rabatten." };
  revalidatePath("/gjester/rabatter");
  return { ok: true, message: "Rabatten er slettet." };
}
