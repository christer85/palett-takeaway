"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getStockContext } from "@/lib/data/stock";
import { userNames } from "@/lib/data/ik";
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

// Lagerbevegelser ------------------------------------------------------------------------------------

/** Svinn, intern bruk eller varemottak uten bestilling. Antall i grunnenhet (positivt tall). */
export async function addMovement(input: { item_id: string; type: "svinn" | "intern" | "mottak"; qty: number; comment: string; occurred_at?: string | null }): Promise<Result> {
  const ctx = await getStockContext();
  if (!["svinn", "intern", "mottak"].includes(input.type)) return fail("Ugyldig type.");
  if (!(input.qty > 0) || input.qty > 1_000_000) return fail("Antall må være større enn 0.");
  if (input.type === "svinn" && !input.comment.trim()) return fail("Skriv kort hva som skjedde, f.eks. «gått ut på dato».");
  const supabase = await createClient();
  const occurred = input.occurred_at ? new Date(input.occurred_at) : new Date();
  if (Number.isNaN(occurred.getTime()) || occurred.getTime() > Date.now() + 5 * 60_000) return fail("Ugyldig tidspunkt.");
  const { error } = await supabase.from("stock_movements").insert({
    location_id: ctx.locationId,
    item_id: input.item_id,
    type: input.type,
    qty: input.type === "mottak" ? input.qty : -input.qty,
    comment: clean(input.comment),
    occurred_at: occurred.toISOString(),
  });
  if (error) return dbError(error, "Kunne ikke registrere.");
  const label = input.type === "svinn" ? "Svinn" : input.type === "intern" ? "Intern bruk" : "Varemottak";
  return done(`${label} er registrert.`);
}

/** Rett en feilført bevegelse: lager en motpostering (originalen beholdes). */
export async function correctMovement(movementId: string, comment: string): Promise<Result> {
  const ctx = await getStockContext();
  if (!ctx.isManager) return fail("Bare ledere kan rette bevegelser.");
  const supabase = await createClient();
  const { data: m } = await supabase.from("stock_movements").select("id, item_id, type, qty, location_id, purchase_order_line_id").eq("id", movementId).maybeSingle();
  if (!m || m.location_id !== ctx.locationId) return fail("Fant ikke bevegelsen.");
  if (m.type === "salg") return fail("Salg rettes fra ordren.");
  const { data: already } = await supabase.from("stock_movements").select("id").eq("corrects_id", movementId).limit(1);
  if (already?.length) return fail("Bevegelsen er allerede rettet.");
  const { error } = await supabase.from("stock_movements").insert({
    location_id: ctx.locationId,
    item_id: m.item_id,
    type: m.type,
    qty: -Number(m.qty),
    corrects_id: m.id,
    purchase_order_line_id: m.purchase_order_line_id,
    comment: clean(comment) ?? "Rettet",
  });
  if (error) return dbError(error, "Kunne ikke rette.");
  return done("Bevegelsen er rettet.");
}

// Varetelling ------------------------------------------------------------------------------------------

export async function startCount(input: { title: string; category_id: string | null }): Promise<Result> {
  const ctx = await getStockContext();
  const supabase = await createClient();
  const { data: open } = await supabase.from("stock_counts").select("id").eq("location_id", ctx.locationId).eq("status", "pagar").limit(1);
  if (open?.length) return { ok: false, message: "Det pågår allerede en telling. Fullfør eller forkast den først.", id: open[0].id };
  let q = supabase.from("stock_items").select("id").eq("organization_id", ctx.organizationId).eq("is_active", true);
  if (input.category_id) q = q.eq("category_id", input.category_id);
  const { data: items } = await q;
  if (!items?.length) return fail("Ingen aktive varer å telle.");
  const { data: count, error } = await supabase
    .from("stock_counts")
    .insert({ location_id: ctx.locationId, title: clean(input.title), category_id: input.category_id })
    .select("id")
    .single();
  if (error) return dbError(error, "Kunne ikke starte tellingen.");
  const { error: e2 } = await supabase
    .from("stock_count_lines")
    .insert(items.map((i) => ({ location_id: ctx.locationId, stock_count_id: count.id, item_id: i.id })));
  if (e2) return dbError(e2, "Kunne ikke legge til varene i tellingen.");
  return done("Tellingen er startet.", count.id);
}

/** Før opp talt antall (grunnenhet). null = ikke talt. Lagres med en gang. */
export async function setCounted(lineId: string, qty: number | null): Promise<Result> {
  const ctx = await getStockContext();
  if (qty !== null && (!(qty >= 0) || qty > 1_000_000)) return fail("Ugyldig antall.");
  const supabase = await createClient();
  const { data: line } = await supabase
    .from("stock_count_lines")
    .select("id, stock_counts!inner (status)")
    .eq("id", lineId)
    .eq("location_id", ctx.locationId)
    .maybeSingle();
  if (!line) return fail("Fant ikke linjen.");
  if ((line.stock_counts as unknown as { status: string }).status !== "pagar") return fail("Tellingen er avsluttet.");
  const { error } = await supabase
    .from("stock_count_lines")
    .update({ counted_qty: qty, counted_by: qty === null ? null : ctx.userId, counted_at: qty === null ? null : new Date().toISOString() })
    .eq("id", lineId);
  if (error) return dbError(error, "Kunne ikke lagre antallet.");
  return { ok: true };
}

export async function finishCount(countId: string): Promise<Result> {
  await getStockContext();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("finish_stock_count", { p_count: countId });
  if (error) return fail(error.message.includes("avsluttet") ? "Tellingen er allerede avsluttet." : "Kunne ikke fullføre tellingen.");
  return done(data ? `Tellingen er fullført. ${data} ${data === 1 ? "vare ble justert" : "varer ble justert"}.` : "Tellingen er fullført. Ingen avvik.", countId);
}

export async function discardCount(countId: string): Promise<Result> {
  const ctx = await getStockContext();
  const supabase = await createClient();
  const { error } = await supabase.from("stock_counts").update({ status: "forkastet" }).eq("id", countId).eq("location_id", ctx.locationId).eq("status", "pagar");
  if (error) return dbError(error, "Kunne ikke forkaste tellingen.");
  return done("Tellingen er forkastet. Beholdningen er ikke endret.", countId);
}

export type HistoryRow = { id: string; type: string; qty: number; occurred_at: string; comment: string | null; by: string; corrected: boolean; corrects: boolean; source: string | null };

/** Siste bevegelser for en vare på valgt sted. */
export async function getItemHistory(itemId: string): Promise<HistoryRow[]> {
  const ctx = await getStockContext();
  const supabase = await createClient();
  const { data } = await supabase
    .from("stock_movements")
    .select("id, type, qty, occurred_at, comment, created_by, corrects_id, purchase_order_line_id, stock_count_id, purchase_order_lines (purchase_orders (number))")
    .eq("location_id", ctx.locationId)
    .eq("item_id", itemId)
    .order("occurred_at", { ascending: false })
    .limit(100);
  const rows = data ?? [];
  const names = await userNames(rows.map((r) => r.created_by));
  const corrected = new Set(rows.map((r) => r.corrects_id).filter(Boolean));
  return rows.map((r) => {
    const po = (r.purchase_order_lines as unknown as { purchase_orders: { number: number } | null } | null)?.purchase_orders;
    return {
      id: r.id,
      type: r.type,
      qty: Number(r.qty),
      occurred_at: r.occurred_at,
      comment: r.comment,
      by: r.created_by ? (names[r.created_by] ?? "Ukjent") : "System",
      corrected: corrected.has(r.id),
      corrects: !!r.corrects_id,
      source: po ? `Bestilling #${po.number}` : r.stock_count_id ? "Varetelling" : null,
    };
  });
}

// Bestillinger ---------------------------------------------------------------------------------------

async function manager() {
  const ctx = await getStockContext();
  return ctx.isManager ? ctx : null;
}

async function itemLine(supabase: Awaited<ReturnType<typeof createClient>>, orgId: string, itemId: string) {
  const { data } = await supabase
    .from("stock_items")
    .select("id, order_unit_name, order_unit_factor, supplier_article_no, price_ore, is_active")
    .eq("id", itemId)
    .eq("organization_id", orgId)
    .maybeSingle();
  return data;
}

/** Ny bestilling (utkast) hos en leverandør, eventuelt med linjer. */
export async function createPurchaseOrder(supplierId: string, lines: { item_id: string; qty: number }[] = [], expectedDate: string | null = null): Promise<Result> {
  const ctx = await manager();
  if (!ctx) return fail("Bare ledere kan lage bestillinger.");
  const supabase = await createClient();
  const { data: sup } = await supabase.from("suppliers").select("id, is_active, is_supplier").eq("id", supplierId).eq("organization_id", ctx.organizationId).maybeSingle();
  if (!sup || !sup.is_active || !sup.is_supplier) return fail("Velg en aktiv leverandør.");
  if (expectedDate && !/^\d{4}-\d{2}-\d{2}$/.test(expectedDate)) return fail("Ugyldig leveringsdato.");
  const { data: po, error } = await supabase
    .from("purchase_orders")
    .insert({ location_id: ctx.locationId, supplier_id: supplierId, expected_date: expectedDate })
    .select("id, number")
    .single();
  if (error) return dbError(error, "Kunne ikke opprette bestillingen.");
  for (const [i, l] of lines.entries()) {
    if (!(l.qty > 0)) continue;
    const it = await itemLine(supabase, ctx.organizationId, l.item_id);
    if (!it) continue;
    const { error: e } = await supabase.from("purchase_order_lines").insert({
      location_id: ctx.locationId,
      purchase_order_id: po.id,
      item_id: it.id,
      qty: l.qty,
      unit_price_ore: it.price_ore,
      order_unit_name: it.order_unit_name,
      order_unit_factor: it.order_unit_factor,
      supplier_article_no: it.supplier_article_no,
      sort_order: i + 1,
    });
    if (e) return dbError(e, "Bestillingen er laget, men ikke alle linjene kunne legges til.");
  }
  return done(`Bestilling #${po.number} er opprettet.`, po.id);
}

export async function addPoLine(poId: string, itemId: string, qty: number): Promise<Result> {
  const ctx = await manager();
  if (!ctx) return fail("Bare ledere kan endre bestillinger.");
  if (!(qty > 0) || qty > 100000) return fail("Antall må være større enn 0.");
  const supabase = await createClient();
  const it = await itemLine(supabase, ctx.organizationId, itemId);
  if (!it) return fail("Fant ikke varen.");
  const { data: existing } = await supabase.from("purchase_order_lines").select("id, qty").eq("purchase_order_id", poId).eq("item_id", itemId).maybeSingle();
  if (existing) {
    const { error } = await supabase.from("purchase_order_lines").update({ qty: Number(existing.qty) + qty }).eq("id", existing.id);
    if (error) return dbError(error, "Kunne ikke oppdatere linjen.");
    return done("Antallet er lagt til linjen som fantes fra før.");
  }
  const { count } = await supabase.from("purchase_order_lines").select("id", { count: "exact", head: true }).eq("purchase_order_id", poId);
  const { error } = await supabase.from("purchase_order_lines").insert({
    location_id: ctx.locationId,
    purchase_order_id: poId,
    item_id: it.id,
    qty,
    unit_price_ore: it.price_ore,
    order_unit_name: it.order_unit_name,
    order_unit_factor: it.order_unit_factor,
    supplier_article_no: it.supplier_article_no,
    sort_order: (count ?? 0) + 1,
  });
  if (error) return dbError(error, "Kunne ikke legge til varen.");
  return done("Varen er lagt til.");
}

/** Endre antall (og pris – bare Full tilgang) på en linje i et utkast. */
export async function updatePoLine(lineId: string, qty: number, unitPriceOre?: number | null): Promise<Result> {
  const ctx = await manager();
  if (!ctx) return fail("Bare ledere kan endre bestillinger.");
  if (!(qty > 0) || qty > 100000) return fail("Antall må være større enn 0.");
  const supabase = await createClient();
  const patch: { qty: number; unit_price_ore?: number | null } = { qty };
  if (unitPriceOre !== undefined) {
    if (!ctx.isAdmin) return fail("Bare Full tilgang kan endre priser.");
    if (unitPriceOre !== null && (!Number.isInteger(unitPriceOre) || unitPriceOre < 0)) return fail("Ugyldig pris.");
    patch.unit_price_ore = unitPriceOre;
  }
  const { error } = await supabase.from("purchase_order_lines").update(patch).eq("id", lineId).eq("location_id", ctx.locationId);
  if (error) return dbError(error, "Kunne ikke lagre linjen.");
  return done("Lagret.");
}

export async function removePoLine(lineId: string): Promise<Result> {
  const ctx = await manager();
  if (!ctx) return fail("Bare ledere kan endre bestillinger.");
  const supabase = await createClient();
  const { error } = await supabase.from("purchase_order_lines").delete().eq("id", lineId).eq("location_id", ctx.locationId);
  if (error) return dbError(error, "Kunne ikke fjerne linjen.");
  return done("Linjen er fjernet.");
}

export async function updatePo(poId: string, patch: { expected_date?: string | null; note?: string }): Promise<Result> {
  const ctx = await manager();
  if (!ctx) return fail("Bare ledere kan endre bestillinger.");
  if (patch.expected_date && !/^\d{4}-\d{2}-\d{2}$/.test(patch.expected_date)) return fail("Ugyldig dato.");
  const supabase = await createClient();
  const row: { expected_date?: string | null; note?: string | null } = {};
  if (patch.expected_date !== undefined) row.expected_date = patch.expected_date || null;
  if (patch.note !== undefined) row.note = clean(patch.note);
  const { error } = await supabase.from("purchase_orders").update(row).eq("id", poId).eq("location_id", ctx.locationId);
  if (error) return dbError(error, "Kunne ikke lagre.");
  return done("Lagret.");
}

export async function setPoStatus(poId: string, status: "sendt" | "kansellert" | "mottatt" | "utkast"): Promise<Result> {
  const ctx = await manager();
  if (!ctx) return fail("Bare ledere kan endre status på bestillinger.");
  const supabase = await createClient();
  const { data: po } = await supabase.from("purchase_orders").select("status, purchase_order_lines (id)").eq("id", poId).eq("location_id", ctx.locationId).maybeSingle();
  if (!po) return fail("Fant ikke bestillingen.");
  const from = po.status;
  const allowed: Record<string, string[]> = {
    sendt: ["utkast"],
    utkast: ["sendt"], // angre «sendt» hvis ingenting er mottatt
    kansellert: ["utkast", "sendt"],
    mottatt: ["delvis_mottatt", "sendt"],
  };
  if (!allowed[status]?.includes(from)) return fail("Kan ikke endre status fra «" + from.replace("_", " ") + "».");
  if (status === "sendt" && !(po.purchase_order_lines ?? []).length) return fail("Legg til minst én vare før du sender.");
  const patch = status === "utkast" ? { status, sent_at: null, sent_by: null } : { status };
  const { error } = await supabase.from("purchase_orders").update(patch).eq("id", poId);
  if (error) return dbError(error, "Kunne ikke endre status.");
  const msg = { sendt: "Bestillingen er merket som sendt.", utkast: "Bestillingen er tilbake som utkast.", kansellert: "Bestillingen er kansellert.", mottatt: "Bestillingen er avsluttet som mottatt." }[status];
  return done(msg);
}

export type ReceiveInput = {
  po_id: string;
  lines: { line_id: string; qty: number }[]; // i bestillingsenhet
  comment: string;
  ik: null | { temperature_c: number | null; packaging_ok: boolean; dates_ok: boolean; labelling_ok: boolean; accepted: boolean; comment: string };
};

/** Varemottak på en bestilling: lager mottaksbevegelser (og IK-Mat varemottakskontroll). */
export async function receivePurchaseOrder(input: ReceiveInput): Promise<Result & { deviationId?: string }> {
  const ctx = await getStockContext();
  const supabase = await createClient();
  const { data: po } = await supabase
    .from("purchase_orders")
    .select("id, number, status, supplier_id, suppliers (name), purchase_order_lines (id, item_id, qty, unit_price_ore, order_unit_factor, stock_items (name))")
    .eq("id", input.po_id)
    .eq("location_id", ctx.locationId)
    .maybeSingle();
  if (!po) return fail("Fant ikke bestillingen.");
  if (!["sendt", "delvis_mottatt"].includes(po.status)) return fail("Bestillingen må være sendt før varer kan tas imot.");
  const lines = new Map((po.purchase_order_lines ?? []).map((l) => [l.id, l]));
  const rows = input.lines.filter((l) => l.qty !== 0);
  for (const l of rows) {
    if (!lines.has(l.line_id)) return fail("Ukjent linje.");
    if (!Number.isFinite(l.qty) || l.qty < 0 || l.qty > 100000) return fail("Ugyldig antall.");
  }
  const ik = input.ik;
  if (!rows.length && !ik) return fail("Skriv inn mottatt antall.");
  if (ik) {
    const allOk = ik.packaging_ok && ik.dates_ok && ik.labelling_ok;
    if ((!allOk || !ik.accepted) && !ik.comment.trim()) return fail("Skriv en kort kommentar om hva som ikke var i orden.");
    if (ik.temperature_c !== null && (ik.temperature_c < -60 || ik.temperature_c > 150)) return fail("Ugyldig temperatur.");
  }

  const now = new Date().toISOString();
  if (rows.length) {
    const { error } = await supabase.from("stock_movements").insert(
      rows.map((l) => {
        const line = lines.get(l.line_id)!;
        const factor = Number(line.order_unit_factor);
        return {
          location_id: ctx.locationId,
          item_id: line.item_id,
          type: "mottak" as const,
          qty: Math.round(l.qty * factor * 1000) / 1000,
          unit_cost_ore: line.unit_price_ore !== null ? line.unit_price_ore / factor : null,
          purchase_order_line_id: line.id,
          occurred_at: now,
          comment: clean(input.comment) ?? `Bestilling #${po.number}`,
        };
      }),
    );
    if (error) return dbError(error, "Kunne ikke registrere varemottaket.");
  }

  let deviationId: string | undefined;
  if (ik) {
    const sup = (po.suppliers as unknown as { name: string } | null)?.name ?? "Ukjent leverandør";
    const items = rows
      .map((l) => {
        const line = lines.get(l.line_id)!;
        return `${(line.stock_items as unknown as { name: string }).name} ${formatNum(l.qty)}`;
      })
      .join(", ");
    const { data, error } = await supabase
      .from("ik_goods_receipts")
      .insert({
        location_id: ctx.locationId,
        received_at: now,
        supplier: sup.slice(0, 200),
        supplier_id: po.supplier_id,
        performed_by: (await supabase.from("employees").select("id").eq("location_id", ctx.locationId).eq("user_id", ctx.userId).eq("is_active", true).maybeSingle()).data?.id ?? null,
        items: `Bestilling #${po.number}${items ? `: ${items}` : ""}`.slice(0, 2000),
        temperature_c: ik.temperature_c,
        packaging_ok: ik.packaging_ok,
        dates_ok: ik.dates_ok,
        labelling_ok: ik.labelling_ok,
        accepted: ik.accepted,
        comment: clean(ik.comment),
        purchase_order_id: po.id,
        created_by: ctx.userId,
      })
      .select("deviation_id")
      .single();
    if (error) return fail(rows.length ? "Varene er tatt imot, men IK-kontrollen kunne ikke lagres. Registrer den under IK-Mat." : "Kunne ikke lagre IK-kontrollen.");
    deviationId = data.deviation_id ?? undefined;
    revalidatePath("/internkontroll", "layout");
  }
  const res = done(
    rows.length
      ? `Varemottaket er registrert${deviationId ? ", og et avvik er opprettet i internkontrollen" : ""}.`
      : `IK-kontrollen er lagret${deviationId ? ", og et avvik er opprettet" : ""}.`,
    po.id,
  );
  return { ...res, deviationId };
}

const formatNum = (n: number) => String(Math.round(n * 1000) / 1000).replace(".", ",");

/** Lag bestillinger (utkast) fra bestillingsforslaget, én per leverandør. */
export async function createOrdersFromSuggestion(groups: { supplier_id: string; expected_date: string | null; lines: { item_id: string; qty: number }[] }[]): Promise<Result & { created?: { id: string; supplier_id: string }[] }> {
  const ctx = await manager();
  if (!ctx) return fail("Bare ledere kan lage bestillinger.");
  const created: { id: string; supplier_id: string }[] = [];
  for (const g of groups) {
    const lines = g.lines.filter((l) => l.qty > 0);
    if (!lines.length) continue;
    const r = await createPurchaseOrder(g.supplier_id, lines, g.expected_date);
    if (!r.ok) return { ...r, message: `${r.message} ${created.length ? `${created.length} bestilling(er) ble laget før feilen.` : ""}`.trim(), created };
    created.push({ id: r.id!, supplier_id: g.supplier_id });
  }
  if (!created.length) return fail("Ingen linjer med antall større enn 0.");
  return { ...done(created.length === 1 ? "Bestillingen er laget som utkast." : `${created.length} bestillinger er laget som utkast.`), created };
}
