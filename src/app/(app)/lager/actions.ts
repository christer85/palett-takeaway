"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getStockContext } from "@/lib/data/stock";
import { ORDER_METHODS, UNITS } from "@/lib/stock";

export type Result = { ok: boolean; message?: string; id?: string };
const fail = (message: string): Result => ({ ok: false, message });
const done = (message: string, id?: string): Result => {
  revalidatePath("/lager", "layout");
  return { ok: true, message, id };
};
const clean = (s: string | null | undefined) => {
  const t = (s ?? "").trim();
  return t ? t : null;
};
const UNIT_SET = new Set<string>(UNITS.map((u) => u.value));
const METHOD_SET = new Set<string>(ORDER_METHODS.map((m) => m.value));

function dbError(error: { code?: string; message: string }, fallback: string): Result {
  if (error.code === "23505") {
    if (error.message.includes("epd")) return fail("EPD-nummeret er allerede brukt på en annen vare.");
    if (error.message.includes("article")) return fail("Art.nr er allerede brukt på en annen vare.");
    if (error.message.includes("gtin")) return fail("Strekkoden er allerede brukt på en annen vare.");
    if (error.message.includes("name")) return fail("Navnet er allerede i bruk.");
    return fail("Finnes fra før.");
  }
  if (error.code === "42501") return fail("Du har ikke tilgang til å gjøre dette.");
  if (error.code === "23514") return fail(error.message.includes("_check") ? "Ugyldig verdi i et av feltene." : error.message);
  return fail(fallback);
}

// Varer --------------------------------------------------------------------------------------------

export type ItemInput = {
  id?: string;
  epd_nr: string;
  article_no: string;
  gtin: string;
  name: string;
  category_id: string | null;
  producer_id: string | null;
  supplier_id: string | null;
  supplier_article_no: string;
  base_unit: string;
  order_unit_name: string;
  order_unit_factor: number;
  price_ore: number | null;
  lead_time_days: number;
  note: string;
  is_active: boolean;
};

function validateItem(v: ItemInput): string | null {
  if (!v.name.trim()) return "Varen må ha et navn.";
  if (v.name.trim().length > 200) return "Navnet kan ha maks 200 tegn.";
  if (clean(v.epd_nr) && !/^\d{1,14}$/.test(v.epd_nr.trim())) return "EPD-nr kan bare inneholde siffer.";
  if (clean(v.gtin) && !/^\d{8,14}$/.test(v.gtin.trim())) return "Strekkoden (GTIN) må ha 8–14 siffer.";
  if (!UNIT_SET.has(v.base_unit)) return "Velg grunnenhet.";
  if (!v.order_unit_name.trim()) return "Skriv navnet på bestillingsenheten, f.eks. kartong.";
  if (!(v.order_unit_factor > 0) || v.order_unit_factor > 100000) return "Omregningen må være et tall større enn 0.";
  if (v.price_ore !== null && (!Number.isInteger(v.price_ore) || v.price_ore < 0)) return "Ugyldig innpris.";
  if (!Number.isInteger(v.lead_time_days) || v.lead_time_days < 0 || v.lead_time_days > 90) return "Leveringstid må være 0–90 dager.";
  return null;
}

export async function saveItem(v: ItemInput): Promise<Result> {
  const ctx = await getStockContext();
  if (!ctx.isAdmin) return fail("Bare Full tilgang kan endre varer og priser.");
  const problem = validateItem(v);
  if (problem) return fail(problem);
  const supabase = await createClient();
  const row = {
    organization_id: ctx.organizationId,
    epd_nr: clean(v.epd_nr),
    article_no: clean(v.article_no),
    gtin: clean(v.gtin),
    name: v.name.trim(),
    category_id: v.category_id || null,
    producer_id: v.producer_id || null,
    supplier_id: v.supplier_id || null,
    supplier_article_no: clean(v.supplier_article_no),
    base_unit: v.base_unit as "stk",
    order_unit_name: v.order_unit_name.trim(),
    order_unit_factor: v.order_unit_factor,
    price_ore: v.price_ore,
    lead_time_days: v.lead_time_days,
    note: clean(v.note),
    is_active: v.is_active,
  };
  if (v.id) {
    const { error } = await supabase.from("stock_items").update(row).eq("id", v.id).eq("organization_id", ctx.organizationId);
    if (error) return dbError(error, "Kunne ikke lagre varen.");
    return done("Varen er lagret.", v.id);
  }
  const { data, error } = await supabase.from("stock_items").insert(row).select("id").single();
  if (error) return dbError(error, "Kunne ikke opprette varen.");
  return done("Varen er opprettet.", data.id);
}

/** Min/maks og hylleplass for valgt sted (ledere). */
export async function saveItemLevels(itemId: string, min: number | null, max: number | null, shelf: string): Promise<Result> {
  const ctx = await getStockContext();
  if (!ctx.isManager) return fail("Bare ledere kan endre min/maks.");
  if ((min !== null && min < 0) || (max !== null && max < 0)) return fail("Min/maks kan ikke være negativ.");
  if (min !== null && max !== null && max < min) return fail("Ønsket beholdning må være minst like stor som minimum.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("stock_item_settings")
    .upsert({ location_id: ctx.locationId, item_id: itemId, min_qty: min, max_qty: max, shelf: clean(shelf) }, { onConflict: "location_id,item_id" });
  if (error) return dbError(error, "Kunne ikke lagre min/maks.");
  return done("Min/maks er lagret.");
}

export async function saveCategory(id: string | null, name: string): Promise<Result> {
  const ctx = await getStockContext();
  if (!ctx.isAdmin) return fail("Bare Full tilgang kan endre kategorier.");
  if (!name.trim()) return fail("Kategorien må ha et navn.");
  const supabase = await createClient();
  if (id) {
    const { error } = await supabase.from("stock_categories").update({ name: name.trim() }).eq("id", id);
    if (error) return dbError(error, "Kunne ikke lagre kategorien.");
    return done("Kategorien er lagret.", id);
  }
  const { data, error } = await supabase.from("stock_categories").insert({ organization_id: ctx.organizationId, name: name.trim() }).select("id").single();
  if (error) return dbError(error, "Kunne ikke opprette kategorien.");
  return done("Kategorien er opprettet.", data.id);
}

// Leverandører ---------------------------------------------------------------------------------------

export type SupplierInput = {
  id?: string;
  name: string;
  is_supplier: boolean;
  is_producer: boolean;
  contact_name: string;
  phone: string;
  email: string;
  order_email: string;
  customer_number: string;
  order_method: string;
  portal_url: string;
  min_order_ore: number | null;
  note: string;
  is_active: boolean;
  slots: { order_weekday: number; order_cutoff: string; delivery_weekday: number }[];
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function saveSupplier(v: SupplierInput): Promise<Result> {
  const ctx = await getStockContext();
  if (!ctx.isAdmin) return fail("Bare Full tilgang kan endre leverandører.");
  if (!v.name.trim()) return fail("Leverandøren må ha et navn.");
  if (!v.is_supplier && !v.is_producer) return fail("Velg om det er leverandør, produsent eller begge.");
  if (!METHOD_SET.has(v.order_method)) return fail("Velg bestillingsmåte.");
  if (clean(v.email) && !EMAIL.test(v.email.trim())) return fail("Ugyldig e-postadresse.");
  if (clean(v.order_email) && !EMAIL.test(v.order_email.trim())) return fail("Ugyldig e-postadresse for bestillinger.");
  let portal = clean(v.portal_url);
  if (portal && !/^https?:\/\//i.test(portal)) portal = `https://${portal}`;
  if (v.order_method === "portal" && !portal) return fail("Legg inn lenke til nettportalen.");
  if (v.min_order_ore !== null && (!Number.isInteger(v.min_order_ore) || v.min_order_ore < 0)) return fail("Ugyldig minste ordreverdi.");
  for (const s of v.slots) {
    if (!(s.order_weekday >= 1 && s.order_weekday <= 7 && s.delivery_weekday >= 1 && s.delivery_weekday <= 7) || !/^\d{2}:\d{2}$/.test(s.order_cutoff))
      return fail("Sjekk bestillingsfrister og leveringsdager.");
  }
  const supabase = await createClient();
  const row = {
    organization_id: ctx.organizationId,
    name: v.name.trim(),
    is_supplier: v.is_supplier,
    is_producer: v.is_producer,
    contact_name: clean(v.contact_name),
    phone: clean(v.phone),
    email: clean(v.email)?.toLowerCase() ?? null,
    order_email: clean(v.order_email)?.toLowerCase() ?? null,
    customer_number: clean(v.customer_number),
    order_method: v.order_method as "epost",
    portal_url: portal,
    min_order_ore: v.min_order_ore,
    note: clean(v.note),
    is_active: v.is_active,
  };
  let id = v.id;
  if (id) {
    const { error } = await supabase.from("suppliers").update(row).eq("id", id).eq("organization_id", ctx.organizationId);
    if (error) return dbError(error, "Kunne ikke lagre leverandøren.");
  } else {
    const { data, error } = await supabase.from("suppliers").insert(row).select("id").single();
    if (error) return dbError(error, "Kunne ikke opprette leverandøren.");
    id = data.id;
  }
  // Leveringsdager: erstatt hele listen
  const unique = [...new Map(v.slots.map((s) => [`${s.order_weekday}-${s.delivery_weekday}`, s])).values()];
  await supabase.from("supplier_delivery_slots").delete().eq("supplier_id", id!);
  if (unique.length) {
    const { error } = await supabase
      .from("supplier_delivery_slots")
      .insert(unique.map((s) => ({ ...s, supplier_id: id!, organization_id: ctx.organizationId })));
    if (error) return dbError(error, "Leverandøren er lagret, men leveringsdagene kunne ikke lagres.");
  }
  return done(v.id ? "Leverandøren er lagret." : "Leverandøren er opprettet.", id);
}

// Import ---------------------------------------------------------------------------------------------

export type ImportItemRow = {
  epd_nr: string | null;
  article_no: string | null;
  gtin: string | null;
  name: string;
  category: string | null;
  producer: string | null;
  supplier: string | null;
  supplier_article_no: string | null;
  base_unit: string;
  order_unit_name: string;
  order_unit_factor: number;
  price_ore: number | null;
  lead_time_days: number | null;
  min_qty: number | null;
  max_qty: number | null;
  note: string | null;
};

/** Importerer varer. Finnes varen fra før (samme EPD-nr eller art.nr), oppdateres den. Ukjente kategorier/leverandører opprettes. */
export async function importItems(rows: ImportItemRow[]): Promise<Result & { created?: number; updated?: number }> {
  const ctx = await getStockContext();
  if (!ctx.isAdmin) return fail("Bare Full tilgang kan importere varer.");
  if (!rows.length) return fail("Ingen rader å importere.");
  if (rows.length > 5000) return fail("Maks 5000 rader per import.");
  const supabase = await createClient();
  const org = ctx.organizationId;

  const [cats, sups, items] = await Promise.all([
    supabase.from("stock_categories").select("id, name").eq("organization_id", org),
    supabase.from("suppliers").select("id, name, is_supplier, is_producer").eq("organization_id", org),
    supabase.from("stock_items").select("id, epd_nr, article_no").eq("organization_id", org),
  ]);
  const catMap = new Map((cats.data ?? []).map((c) => [c.name.toLowerCase(), c.id]));
  const supMap = new Map((sups.data ?? []).map((s) => [s.name.toLowerCase(), s]));

  // Opprett manglende kategorier og leverandører/produsenter
  const newCats = [...new Set(rows.map((r) => r.category?.trim()).filter((x): x is string => !!x && !catMap.has(x.toLowerCase())))];
  if (newCats.length) {
    const { data, error } = await supabase.from("stock_categories").insert(newCats.map((name) => ({ organization_id: org, name }))).select("id, name");
    if (error) return dbError(error, "Kunne ikke opprette kategorier.");
    for (const c of data) catMap.set(c.name.toLowerCase(), c.id);
  }
  const wanted = new Map<string, { name: string; supplier: boolean; producer: boolean }>();
  for (const r of rows) {
    for (const [name, kind] of [[r.supplier, "supplier"], [r.producer, "producer"]] as const) {
      const n = name?.trim();
      if (!n) continue;
      const w = wanted.get(n.toLowerCase()) ?? { name: n, supplier: false, producer: false };
      if (kind === "supplier") w.supplier = true;
      else w.producer = true;
      wanted.set(n.toLowerCase(), w);
    }
  }
  const newSups = [...wanted.entries()].filter(([k]) => !supMap.has(k)).map(([, w]) => w);
  if (newSups.length) {
    const { data, error } = await supabase
      .from("suppliers")
      .insert(newSups.map((w) => ({ organization_id: org, name: w.name, is_supplier: w.supplier || !w.producer, is_producer: w.producer })))
      .select("id, name, is_supplier, is_producer");
    if (error) return dbError(error, "Kunne ikke opprette leverandører.");
    for (const s of data) supMap.set(s.name.toLowerCase(), s);
  }
  // Eksisterende leverandør brukt som produsent: merk den som produsent
  for (const [k, w] of wanted) {
    const s = supMap.get(k);
    if (s && w.producer && !s.is_producer) await supabase.from("suppliers").update({ is_producer: true }).eq("id", s.id);
  }

  const byEpd = new Map((items.data ?? []).filter((i) => i.epd_nr).map((i) => [i.epd_nr!, i.id]));
  const byArt = new Map((items.data ?? []).filter((i) => i.article_no).map((i) => [i.article_no!.toLowerCase(), i.id]));
  let created = 0;
  let updated = 0;
  const levels: { item_id: string; min_qty: number | null; max_qty: number | null }[] = [];

  for (const [i, r] of rows.entries()) {
    const v: ItemInput = {
      epd_nr: r.epd_nr ?? "",
      article_no: r.article_no ?? "",
      gtin: r.gtin ?? "",
      name: r.name,
      category_id: r.category ? (catMap.get(r.category.trim().toLowerCase()) ?? null) : null,
      producer_id: r.producer ? (supMap.get(r.producer.trim().toLowerCase())?.id ?? null) : null,
      supplier_id: r.supplier ? (supMap.get(r.supplier.trim().toLowerCase())?.id ?? null) : null,
      supplier_article_no: r.supplier_article_no ?? "",
      base_unit: r.base_unit,
      order_unit_name: r.order_unit_name,
      order_unit_factor: r.order_unit_factor,
      price_ore: r.price_ore,
      lead_time_days: r.lead_time_days ?? 2,
      note: r.note ?? "",
      is_active: true,
    };
    const problem = validateItem(v);
    if (problem) return fail(`Rad ${i + 1} («${r.name || "uten navn"}»): ${problem} Ingenting etter denne raden ble importert.`);
    const existing = (v.epd_nr && byEpd.get(v.epd_nr.trim())) || (v.article_no && byArt.get(v.article_no.trim().toLowerCase())) || null;
    const row = {
      organization_id: org,
      epd_nr: clean(v.epd_nr),
      article_no: clean(v.article_no),
      gtin: clean(v.gtin),
      name: v.name.trim(),
      category_id: v.category_id,
      producer_id: v.producer_id,
      supplier_id: v.supplier_id,
      supplier_article_no: clean(v.supplier_article_no),
      base_unit: v.base_unit as "stk",
      order_unit_name: v.order_unit_name.trim(),
      order_unit_factor: v.order_unit_factor,
      price_ore: v.price_ore,
      lead_time_days: v.lead_time_days,
      note: clean(v.note),
    };
    let id = existing;
    if (existing) {
      const { error } = await supabase.from("stock_items").update(row).eq("id", existing);
      if (error) return { ...dbError(error, "Kunne ikke oppdatere varen."), message: `Rad ${i + 1} («${r.name}»): ${dbError(error, "Kunne ikke oppdatere varen.").message} ${created + updated} rader er importert.`, created, updated };
      updated++;
    } else {
      const { data, error } = await supabase.from("stock_items").insert(row).select("id").single();
      if (error) return { ...dbError(error, "Kunne ikke opprette varen."), message: `Rad ${i + 1} («${r.name}»): ${dbError(error, "Kunne ikke opprette varen.").message} ${created + updated} rader er importert.`, created, updated };
      id = data.id;
      created++;
      if (row.epd_nr) byEpd.set(row.epd_nr, id);
      if (row.article_no) byArt.set(row.article_no.toLowerCase(), id);
    }
    if (r.min_qty !== null || r.max_qty !== null) levels.push({ item_id: id!, min_qty: r.min_qty, max_qty: r.max_qty });
  }
  if (levels.length) {
    await supabase
      .from("stock_item_settings")
      .upsert(levels.map((l) => ({ ...l, location_id: ctx.locationId })), { onConflict: "location_id,item_id" });
  }
  revalidatePath("/lager", "layout");
  return { ok: true, message: `Importert: ${created} nye og ${updated} oppdaterte varer.`, created, updated };
}

export type ImportSupplierRow = {
  name: string;
  contact_name: string | null;
  phone: string | null;
  email: string | null;
  customer_number: string | null;
  order_method: string | null;
  portal_url: string | null;
  min_order_ore: number | null;
  is_producer: boolean;
  note: string | null;
};

/** Importerer leverandører. Samme navn = oppdater. */
export async function importSuppliers(rows: ImportSupplierRow[]): Promise<Result> {
  const ctx = await getStockContext();
  if (!ctx.isAdmin) return fail("Bare Full tilgang kan importere leverandører.");
  if (!rows.length) return fail("Ingen rader å importere.");
  const supabase = await createClient();
  const { data: existing } = await supabase.from("suppliers").select("id, name").eq("organization_id", ctx.organizationId);
  const byName = new Map((existing ?? []).map((s) => [s.name.toLowerCase(), s.id]));
  let created = 0;
  let updated = 0;
  for (const [i, r] of rows.entries()) {
    if (!r.name?.trim()) return fail(`Rad ${i + 1}: mangler navn.`);
    const method = r.order_method && METHOD_SET.has(r.order_method) ? r.order_method : r.portal_url ? "portal" : r.email ? "epost" : "telefon";
    let portal = clean(r.portal_url);
    if (portal && !/^https?:\/\//i.test(portal)) portal = `https://${portal}`;
    const row = {
      organization_id: ctx.organizationId,
      name: r.name.trim(),
      contact_name: clean(r.contact_name),
      phone: clean(r.phone),
      email: clean(r.email)?.toLowerCase() ?? null,
      customer_number: clean(r.customer_number),
      order_method: method as "epost",
      portal_url: portal,
      min_order_ore: r.min_order_ore,
      note: clean(r.note),
      ...(r.is_producer ? { is_producer: true } : {}),
    };
    const id = byName.get(row.name.toLowerCase());
    const { error } = id
      ? await supabase.from("suppliers").update(row).eq("id", id)
      : await supabase.from("suppliers").insert(row);
    if (error) return fail(`Rad ${i + 1} («${r.name}»): ${dbError(error, "kunne ikke lagres.").message} ${created + updated} rader er importert.`);
    if (id) updated++;
    else created++;
  }
  revalidatePath("/lager", "layout");
  return { ok: true, message: `Importert: ${created} nye og ${updated} oppdaterte leverandører.` };
}
