"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/locations";
import { deviationNo } from "@/lib/ik";
import type { Database } from "@/lib/supabase/database.types";

type Result = { ok: boolean; message: string; deviationId?: string | null };
const fail = (message: string): Result => ({ ok: false, message });
type Freq = Database["public"]["Enums"]["ik_frequency"];
type UnitKind = Database["public"]["Enums"]["ik_unit_kind"];

async function ctx() {
  const { current, userId } = await getAccess();
  if (!current || !userId) return null;
  return { loc: current.id, userId, isManager: current.role !== "employee", supabase: await createClient() };
}
const refresh = () => {
  revalidatePath("/internkontroll", "layout");
  revalidatePath("/");
};
const clean = (s: string | null | undefined, max: number) => {
  const t = (s ?? "").trim();
  return t ? t.slice(0, max) : null;
};
const num = (v: number | null | undefined) => (v === null || v === undefined || Number.isNaN(v) ? null : Math.round(v * 10) / 10);

async function deviationLabel(supabase: Awaited<ReturnType<typeof createClient>>, id: string | null) {
  if (!id) return null;
  const { data } = await supabase.from("ik_deviations").select("year, number").eq("id", id).maybeSingle();
  return data ? deviationNo(data.year, data.number) : null;
}

// Temperatur -------------------------------------------------------------------

export async function logTemperature(unitId: string, value: number, comment: string): Promise<Result> {
  const c = await ctx();
  if (!c) return fail("Du er ikke logget inn.");
  const v = num(value);
  if (v === null || v < -60 || v > 150) return fail("Skriv inn en temperatur mellom −60 og 150 °C.");
  const { data, error } = await c.supabase
    .from("ik_temperature_logs")
    .insert({ location_id: c.loc, unit_id: unitId, value_c: v, comment: clean(comment, 1000), created_by: c.userId })
    .select("deviation_id")
    .single();
  if (error) return fail("Kunne ikke lagre målingen.");
  refresh();
  if (data.deviation_id) {
    const no = await deviationLabel(c.supabase, data.deviation_id);
    return { ok: true, deviationId: data.deviation_id, message: `Utenfor grensen. Avvik ${no ?? ""} er opprettet – følg opp med en gang.` };
  }
  return { ok: true, message: "Temperaturen er lagret." };
}

// Varemottak ---------------------------------------------------------------------

export type ReceiptInput = {
  supplier: string;
  items: string;
  temperature_c: number | null;
  packaging_ok: boolean;
  dates_ok: boolean;
  labelling_ok: boolean;
  accepted: boolean;
  comment: string;
};

export async function logGoodsReceipt(input: ReceiptInput): Promise<Result> {
  const c = await ctx();
  if (!c) return fail("Du er ikke logget inn.");
  const supplier = clean(input.supplier, 200);
  if (!supplier) return fail("Skriv hvem varene kom fra.");
  const t = num(input.temperature_c);
  if (t !== null && (t < -60 || t > 150)) return fail("Ugyldig temperatur.");
  const allOk = input.packaging_ok && input.dates_ok && input.labelling_ok;
  if ((!allOk || !input.accepted) && !clean(input.comment, 10)) return fail("Skriv en kort kommentar om hva som ikke var i orden.");
  const { data, error } = await c.supabase
    .from("ik_goods_receipts")
    .insert({
      location_id: c.loc,
      supplier,
      items: clean(input.items, 2000),
      temperature_c: t,
      packaging_ok: input.packaging_ok,
      dates_ok: input.dates_ok,
      labelling_ok: input.labelling_ok,
      accepted: input.accepted,
      comment: clean(input.comment, 2000),
      created_by: c.userId,
    })
    .select("deviation_id")
    .single();
  if (error) return fail("Kunne ikke lagre varemottaket.");
  refresh();
  if (data.deviation_id) {
    const no = await deviationLabel(c.supabase, data.deviation_id);
    return { ok: true, deviationId: data.deviation_id, message: `Varemottaket er lagret, og avvik ${no ?? ""} er opprettet.` };
  }
  return { ok: true, message: "Varemottaket er lagret." };
}

// Renhold --------------------------------------------------------------------------

export async function logCleaning(checklistId: string, itemsDone: string[], comment: string): Promise<Result> {
  const c = await ctx();
  if (!c) return fail("Du er ikke logget inn.");
  const { data: list } = await c.supabase.from("ik_cleaning_checklists").select("items").eq("id", checklistId).maybeSingle();
  if (!list) return fail("Fant ikke renholdslisten.");
  const valid = new Set((list.items as string[]) ?? []);
  const done = [...new Set(itemsDone)].filter((i) => valid.has(i));
  if (!done.length) return fail("Kryss av minst ett punkt.");
  if (done.length < valid.size && !clean(comment, 10)) return fail("Ikke alle punkter er krysset av. Skriv en kort kommentar om hvorfor.");
  const { error } = await c.supabase
    .from("ik_cleaning_logs")
    .insert({ location_id: c.loc, checklist_id: checklistId, items_done: done, comment: clean(comment, 1000), created_by: c.userId });
  if (error) return fail("Kunne ikke lagre renholdet.");
  refresh();
  revalidatePath("/min", "layout");
  revalidatePath("/vaktplan/i-dag");
  return { ok: true, message: done.length === valid.size ? "Renholdet er registrert. Bra jobba!" : "Renholdet er registrert med kommentar." };
}

// Feilregistreringer: ledere kan fjerne (myk sletting) -----------------------------------

export async function removeLog(table: "ik_temperature_logs" | "ik_goods_receipts" | "ik_cleaning_logs", id: string): Promise<Result> {
  const c = await ctx();
  if (!c?.isManager) return fail("Bare ledere kan fjerne registreringer.");
  if (!["ik_temperature_logs", "ik_goods_receipts", "ik_cleaning_logs"].includes(table)) return fail("Ugyldig.");
  const { error } = await c.supabase.from(table).update({ deleted_at: new Date().toISOString() }).eq("id", id).eq("location_id", c.loc);
  if (error) return fail("Kunne ikke fjerne registreringen.");
  refresh();
  return { ok: true, message: "Registreringen er flyttet til arkivet." };
}

// Oppsett (ledere) -------------------------------------------------------------------

export type UnitInput = { id?: string; name: string; kind: UnitKind; min_c: number; max_c: number; placement: string; is_active: boolean };

export async function saveUnit(input: UnitInput): Promise<Result> {
  const c = await ctx();
  if (!c?.isManager) return fail("Bare ledere kan endre enheter.");
  const name = clean(input.name, 100);
  if (!name) return fail("Gi enheten et navn.");
  const min = num(input.min_c);
  const max = num(input.max_c);
  if (min === null || max === null || min >= max) return fail("Minimum må være lavere enn maksimum.");
  if (!["kjol", "frys", "varmholding"].includes(input.kind)) return fail("Ugyldig type.");
  const row = { name, kind: input.kind, min_c: min, max_c: max, placement: clean(input.placement, 200), is_active: input.is_active };
  const { error } = input.id
    ? await c.supabase.from("ik_cold_units").update(row).eq("id", input.id).eq("location_id", c.loc)
    : await c.supabase.from("ik_cold_units").insert({ ...row, location_id: c.loc, created_by: c.userId, sort_order: 99 });
  if (error) return fail("Kunne ikke lagre enheten.");
  refresh();
  return { ok: true, message: input.id ? "Enheten er lagret." : "Enheten er lagt til." };
}

export type ChecklistInput = { id?: string; name: string; area: string; frequency: Freq; items: string[]; is_active: boolean; timing: "apning" | "stenging" | null };

export async function saveChecklist(input: ChecklistInput): Promise<Result> {
  const c = await ctx();
  if (!c?.isManager) return fail("Bare ledere kan endre renholdslister.");
  const name = clean(input.name, 100);
  if (!name) return fail("Gi listen et navn.");
  const items = input.items.map((i) => i.trim().slice(0, 200)).filter(Boolean).slice(0, 40);
  if (!items.length) return fail("Legg til minst ett punkt.");
  if (new Set(items).size !== items.length) return fail("To punkter har samme tekst.");
  const timing = input.timing === "apning" || input.timing === "stenging" ? input.timing : null;
  // Åpnings- og stengelister tas hver dag
  const row = { name, area: clean(input.area, 200), frequency: timing ? ("daglig" as const) : input.frequency, items, is_active: input.is_active, timing };
  const { error } = input.id
    ? await c.supabase.from("ik_cleaning_checklists").update(row).eq("id", input.id).eq("location_id", c.loc)
    : await c.supabase.from("ik_cleaning_checklists").insert({ ...row, location_id: c.loc, created_by: c.userId, sort_order: 99 });
  if (error) return fail("Kunne ikke lagre listen.");
  refresh();
  return { ok: true, message: input.id ? "Listen er lagret." : "Listen er lagt til." };
}

export async function archiveSetup(table: "ik_cold_units" | "ik_cleaning_checklists", id: string): Promise<Result> {
  const c = await ctx();
  if (!c?.isManager) return fail("Bare ledere kan fjerne.");
  if (!["ik_cold_units", "ik_cleaning_checklists"].includes(table)) return fail("Ugyldig.");
  const { error } = await c.supabase.from(table).update({ deleted_at: new Date().toISOString(), is_active: false }).eq("id", id).eq("location_id", c.loc);
  if (error) return fail("Kunne ikke fjerne.");
  refresh();
  return { ok: true, message: "Fjernet. Historikken beholdes i arkivet." };
}

export async function renewQr(unitId: string): Promise<Result> {
  const c = await ctx();
  if (!c?.isManager) return fail("Bare ledere kan lage ny QR-kode.");
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const token = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  const { error } = await c.supabase.from("ik_cold_units").update({ qr_token: token }).eq("id", unitId).eq("location_id", c.loc);
  if (error) return fail("Kunne ikke lage ny kode.");
  refresh();
  return { ok: true, message: "Ny QR-kode er laget. Skriv ut lappen på nytt." };
}
