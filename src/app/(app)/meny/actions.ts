"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/locations";
import { ALLERGENS, NUTRIENTS, type Nutrition } from "@/lib/allergens";
import { isManagerRole } from "@/lib/roles";

export type Result = { ok: boolean; message?: string; id?: string };

const fail = (message: string): Result => ({ ok: false, message });
const done = (message?: string, id?: string): Result => {
  revalidatePath("/meny", "layout");
  revalidatePath("/");
  revalidatePath("/internkontroll", "layout");
  return { ok: true, message, id };
};

/** Bare Full tilgang og Leder kan endre menyen. RLS håndhever det samme i databasen. */
async function editor() {
  const { current } = await getAccess();
  if (!current || !isManagerRole(current.role)) return null;
  return { locationId: current.id, supabase: await createClient() };
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const clean = (s: string | null | undefined) => {
  const t = (s ?? "").trim();
  return t === "" ? null : t;
};

// Produkter -------------------------------------------------------------------

export type ProductInput = {
  id?: string;
  category_id: string;
  goods_group_id: string | null;
  name: string;
  description: string | null;
  price_ore: number;
  image_url: string | null;
  sell_pos: boolean;
  sell_online: boolean;
  allow_pickup: boolean;
  allow_delivery: boolean;
  available_from: string | null;
  available_to: string | null;
  is_sold_out: boolean;
  is_active: boolean;
  option_group_ids: string[];
  /** null = ikke registrert, [] = ingen allergener */
  allergens: string[] | null;
  may_contain: string[];
  nutrition: Nutrition | null;
  portion_g: number | null;
};

const ALLERGEN_CODES = new Set<string>(ALLERGENS.map((a) => a.code));
const NUTRIENT_KEYS = new Set<string>(NUTRIENTS.map((n) => n.key));

function cleanNutrition(n: Nutrition | null): Nutrition | null {
  if (!n) return null;
  const out: Nutrition = {};
  for (const [k, val] of Object.entries(n)) {
    if (!NUTRIENT_KEYS.has(k) || val === null || val === undefined) continue;
    if (typeof val !== "number" || !Number.isFinite(val) || val < 0 || val > 10000) continue;
    out[k as keyof Nutrition] = Math.round(val * 10) / 10;
  }
  return Object.keys(out).length ? out : null;
}

export async function saveProduct(input: ProductInput): Promise<Result> {
  const ctx = await editor();
  if (!ctx) return fail("Du har ikke tilgang til å endre menyen.");
  const name = input.name.trim();
  if (!name) return fail("Produktet må ha et navn.");
  if (name.length > 80) return fail("Navnet kan ha maks 80 tegn.");
  if (!Number.isInteger(input.price_ore) || input.price_ore < 0 || input.price_ore > 10_000_00) return fail("Ugyldig pris.");
  if (!input.sell_pos && !input.sell_online) return fail("Velg minst én kanal (Kasse eller Nett).");
  const from = clean(input.available_from);
  const to = clean(input.available_to);
  if ((from && !TIME.test(from)) || (to && !TIME.test(to)) || (!!from !== !!to)) return fail("Fyll inn både fra og til, eller velg alle tider.");
  if (input.allergens && input.allergens.some((a) => !ALLERGEN_CODES.has(a))) return fail("Ukjent allergen.");
  if (input.may_contain.some((a) => !ALLERGEN_CODES.has(a))) return fail("Ukjent allergen.");
  if (input.portion_g !== null && (!Number.isInteger(input.portion_g) || input.portion_g <= 0 || input.portion_g > 5000)) return fail("Ugyldig porsjonsvekt.");
  const allergens = input.allergens ? [...new Set(input.allergens)] : null;
  const mayContain = [...new Set(input.may_contain)].filter((a) => !allergens?.includes(a));

  const row = {
    location_id: ctx.locationId,
    category_id: input.category_id,
    goods_group_id: input.goods_group_id,
    kind: "product" as const,
    name,
    description: clean(input.description),
    price_ore: input.price_ore,
    image_url: input.image_url,
    sell_pos: input.sell_pos,
    sell_online: input.sell_online,
    allow_pickup: input.allow_pickup,
    allow_delivery: input.allow_delivery,
    available_from: from,
    available_to: to,
    is_sold_out: input.is_sold_out,
    is_active: input.is_active,
    allergens,
    may_contain: mayContain,
    nutrition: cleanNutrition(input.nutrition),
    portion_g: input.portion_g,
  };

  let id = input.id;
  const sameSet = (a: string[] | null, b: string[] | null) => (a === null || b === null ? a === b : a.length === b.length && a.every((x) => b.includes(x)));
  let checkedAt: string | null | undefined = allergens ? new Date().toISOString() : null;
  if (id) {
    const { data: prev } = await ctx.supabase.from("products").select("allergens, may_contain").eq("id", id).maybeSingle();
    if (prev && sameSet(prev.allergens, allergens) && sameSet(prev.may_contain, mayContain)) checkedAt = undefined;
  }
  const rowWithCheck = checkedAt === undefined ? row : { ...row, allergens_checked_at: checkedAt };
  if (id) {
    const { error } = await ctx.supabase.from("products").update(rowWithCheck).eq("id", id).eq("location_id", ctx.locationId);
    if (error) return fail("Kunne ikke lagre produktet.");
  } else {
    const { data: last } = await ctx.supabase
      .from("products")
      .select("sort_order")
      .eq("category_id", input.category_id)
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle();
    const { data, error } = await ctx.supabase
      .from("products")
      .insert({ ...rowWithCheck, sort_order: (last?.sort_order ?? 0) + 1 })
      .select("id")
      .single();
    if (error) return fail("Kunne ikke opprette produktet.");
    id = data.id;
  }

  // Tilvalgsgrupper: erstatt koblingene
  await ctx.supabase.from("product_option_groups").delete().eq("product_id", id);
  if (input.option_group_ids.length) {
    const { error } = await ctx.supabase.from("product_option_groups").insert(
      input.option_group_ids.map((g, i) => ({ product_id: id!, option_group_id: g, location_id: ctx.locationId, sort_order: i + 1 })),
    );
    if (error) return fail("Produktet er lagret, men tilvalgene kunne ikke kobles.");
  }
  return done(input.id ? "Produktet er lagret." : "Produktet er lagt til.", id);
}

export async function deleteProduct(id: string): Promise<Result> {
  const ctx = await editor();
  if (!ctx) return fail("Du har ikke tilgang til å endre menyen.");
  const { error } = await ctx.supabase.from("products").delete().eq("id", id).eq("location_id", ctx.locationId);
  return error ? fail("Kunne ikke slette.") : done("Slettet.");
}

export async function addHeading(categoryId: string, name: string): Promise<Result> {
  const ctx = await editor();
  if (!ctx) return fail("Du har ikke tilgang til å endre menyen.");
  const n = name.trim();
  if (!n) return fail("Skriv inn en overskrift.");
  const { data: last } = await ctx.supabase
    .from("products")
    .select("sort_order")
    .eq("category_id", categoryId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await ctx.supabase.from("products").insert({
    location_id: ctx.locationId,
    category_id: categoryId,
    kind: "heading",
    name: n,
    price_ore: 0,
    sort_order: (last?.sort_order ?? 0) + 1,
  });
  return error ? fail("Kunne ikke legge til overskriften.") : done("Mellomoverskriften er lagt til.");
}

export async function renameHeading(id: string, name: string): Promise<Result> {
  const ctx = await editor();
  if (!ctx) return fail("Du har ikke tilgang til å endre menyen.");
  const n = name.trim();
  if (!n) return fail("Skriv inn en overskrift.");
  const { error } = await ctx.supabase.from("products").update({ name: n }).eq("id", id).eq("kind", "heading");
  return error ? fail("Kunne ikke lagre.") : done();
}

export async function reorderProducts(ids: string[]): Promise<Result> {
  const ctx = await editor();
  if (!ctx) return fail("Du har ikke tilgang til å endre menyen.");
  const { error } = await ctx.supabase.rpc("reorder_products", { ids });
  return error ? fail("Kunne ikke lagre rekkefølgen.") : done();
}

export async function setSoldOut(kind: "product" | "option", id: string, soldOut: boolean): Promise<Result> {
  const ctx = await editor();
  if (!ctx) return fail("Du har ikke tilgang til å endre menyen.");
  const { error } =
    kind === "product"
      ? await ctx.supabase.from("products").update({ is_sold_out: soldOut }).eq("id", id)
      : await ctx.supabase.from("product_options").update({ is_sold_out: soldOut }).eq("id", id);
  return error ? fail("Kunne ikke lagre.") : done();
}

// Kategorier ------------------------------------------------------------------

export async function saveCategory(input: { id?: string; name: string; is_visible: boolean }): Promise<Result> {
  const ctx = await editor();
  if (!ctx) return fail("Du har ikke tilgang til å endre menyen.");
  const name = input.name.trim();
  if (!name) return fail("Kategorien må ha et navn.");
  if (input.id) {
    const { error } = await ctx.supabase.from("categories").update({ name, is_visible: input.is_visible }).eq("id", input.id);
    return error ? fail("Kunne ikke lagre kategorien.") : done("Kategorien er lagret.", input.id);
  }
  const { data: last } = await ctx.supabase
    .from("categories")
    .select("sort_order")
    .eq("location_id", ctx.locationId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { data, error } = await ctx.supabase
    .from("categories")
    .insert({ location_id: ctx.locationId, name, is_visible: input.is_visible, sort_order: (last?.sort_order ?? 0) + 1 })
    .select("id")
    .single();
  return error ? fail("Kunne ikke opprette kategorien.") : done("Kategorien er opprettet.", data.id);
}

export async function deleteCategory(id: string): Promise<Result> {
  const ctx = await editor();
  if (!ctx) return fail("Du har ikke tilgang til å endre menyen.");
  const { count } = await ctx.supabase.from("products").select("id", { count: "exact", head: true }).eq("category_id", id).eq("kind", "product");
  if ((count ?? 0) > 0) return fail("Flytt eller slett produktene i kategorien først.");
  const { error } = await ctx.supabase.from("categories").delete().eq("id", id).eq("location_id", ctx.locationId);
  return error ? fail("Kunne ikke slette kategorien.") : done("Kategorien er slettet.");
}

export async function reorderCategories(ids: string[]): Promise<Result> {
  const ctx = await editor();
  if (!ctx) return fail("Du har ikke tilgang til å endre menyen.");
  const { error } = await ctx.supabase.rpc("reorder_categories", { ids });
  return error ? fail("Kunne ikke lagre rekkefølgen.") : done();
}

// Tilvalg og varianter ----------------------------------------------------------

export type OptionGroupInput = {
  id?: string;
  name: string;
  min_select: number;
  max_select: number;
  options: { id?: string; name: string; price_delta_ore: number; is_default: boolean; is_sold_out: boolean; allergens: string[] }[];
};

export async function saveOptionGroup(input: OptionGroupInput): Promise<Result> {
  const ctx = await editor();
  if (!ctx) return fail("Du har ikke tilgang til å endre menyen.");
  const name = input.name.trim();
  if (!name) return fail("Gruppen må ha et navn.");
  const options = input.options.map((o) => ({ ...o, name: o.name.trim() })).filter((o) => o.name);
  if (!options.length) return fail("Legg til minst ett valg.");
  if (input.min_select < 0 || input.max_select < 1 || input.max_select < input.min_select) return fail("Ugyldig minimum/maksimum.");
  if (input.min_select > options.length) return fail("Minimum kan ikke være høyere enn antall valg.");

  let id = input.id;
  const groupRow = { name, min_select: input.min_select, max_select: input.max_select };
  if (id) {
    const { error } = await ctx.supabase.from("option_groups").update(groupRow).eq("id", id);
    if (error) return fail("Kunne ikke lagre gruppen.");
  } else {
    const { data, error } = await ctx.supabase.from("option_groups").insert({ ...groupRow, location_id: ctx.locationId }).select("id").single();
    if (error) return fail("Kunne ikke opprette gruppen.");
    id = data.id;
  }

  // Slett valg som er fjernet, oppdater resten og legg til nye
  const keep = options.filter((o) => o.id).map((o) => o.id!);
  let del = ctx.supabase.from("product_options").delete().eq("option_group_id", id);
  if (keep.length) del = del.not("id", "in", `(${keep.join(",")})`);
  await del;

  for (const [i, o] of options.entries()) {
    const row = { name: o.name, price_delta_ore: o.price_delta_ore, is_default: o.is_default, is_sold_out: o.is_sold_out, allergens: [...new Set(o.allergens)].filter((a) => ALLERGEN_CODES.has(a)), sort_order: i + 1 };
    const { error } = o.id
      ? await ctx.supabase.from("product_options").update(row).eq("id", o.id)
      : await ctx.supabase.from("product_options").insert({ ...row, option_group_id: id!, location_id: ctx.locationId });
    if (error) return fail("Kunne ikke lagre alle valgene.");
  }
  return done("Tilvalgene er lagret.", id);
}

export async function deleteOptionGroup(id: string): Promise<Result> {
  const ctx = await editor();
  if (!ctx) return fail("Du har ikke tilgang til å endre menyen.");
  const { error } = await ctx.supabase.from("option_groups").delete().eq("id", id).eq("location_id", ctx.locationId);
  return error ? fail("Kunne ikke slette gruppen.") : done("Gruppen er slettet.");
}

// Import ----------------------------------------------------------------------

export async function importProducts(
  categoryId: string,
  rows: { name: string; description: string | null; price_ore: number }[],
): Promise<Result> {
  const ctx = await editor();
  if (!ctx) return fail("Du har ikke tilgang til å endre menyen.");
  const valid = rows.filter((r) => r.name.trim() && Number.isInteger(r.price_ore) && r.price_ore >= 0).slice(0, 200);
  if (!valid.length) return fail("Fant ingen gyldige rader.");
  const { data: last } = await ctx.supabase
    .from("products")
    .select("sort_order")
    .eq("category_id", categoryId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const start = (last?.sort_order ?? 0) + 1;
  const { error } = await ctx.supabase.from("products").insert(
    valid.map((r, i) => ({
      location_id: ctx.locationId,
      category_id: categoryId,
      name: r.name.trim().slice(0, 80),
      description: clean(r.description),
      price_ore: r.price_ore,
      sort_order: start + i,
    })),
  );
  return error ? fail("Importen feilet.") : done(`${valid.length} produkter er importert.`);
}

// Varegrupper -----------------------------------------------------------------

export type GoodsGroupInput = {
  id?: string;
  name: string;
  vat_takeaway_bp: number;
  vat_eat_in_bp: number;
  vat_delivery_bp: number;
  product_ids: string[];
};

export async function saveGoodsGroup(input: GoodsGroupInput): Promise<Result> {
  const ctx = await editor();
  if (!ctx) return fail("Du har ikke tilgang til å endre menyen.");
  const name = input.name.trim();
  if (!name) return fail("Varegruppen må ha et navn.");
  for (const v of [input.vat_takeaway_bp, input.vat_eat_in_bp, input.vat_delivery_bp])
    if (!Number.isInteger(v) || v < 0 || v > 10000) return fail("Ugyldig mva-sats.");

  const row = { name, vat_takeaway_bp: input.vat_takeaway_bp, vat_eat_in_bp: input.vat_eat_in_bp, vat_delivery_bp: input.vat_delivery_bp };
  let id = input.id;
  if (id) {
    const { error } = await ctx.supabase.from("goods_groups").update(row).eq("id", id);
    if (error) return fail(error.code === "23505" ? "Det finnes allerede en varegruppe med det navnet." : "Kunne ikke lagre varegruppen.");
  } else {
    const { data, error } = await ctx.supabase.from("goods_groups").insert({ ...row, location_id: ctx.locationId }).select("id").single();
    if (error) return fail(error.code === "23505" ? "Det finnes allerede en varegruppe med det navnet." : "Kunne ikke opprette varegruppen.");
    id = data.id;
  }

  // Knytt valgte produkter til gruppen; produkter som er tatt ut, mister varegruppen
  await ctx.supabase.from("products").update({ goods_group_id: null }).eq("goods_group_id", id).not("id", "in", `(${input.product_ids.join(",") || "00000000-0000-0000-0000-000000000000"})`);
  if (input.product_ids.length) {
    const { error } = await ctx.supabase.from("products").update({ goods_group_id: id }).in("id", input.product_ids).eq("location_id", ctx.locationId);
    if (error) return fail("Varegruppen er lagret, men produktene kunne ikke knyttes.");
  }
  return done("Varegruppen er lagret.", id);
}

export async function deleteGoodsGroup(id: string): Promise<Result> {
  const ctx = await editor();
  if (!ctx) return fail("Du har ikke tilgang til å endre menyen.");
  const { count } = await ctx.supabase.from("products").select("id", { count: "exact", head: true }).eq("goods_group_id", id);
  if ((count ?? 0) > 0) return fail("Flytt produktene til en annen varegruppe først.");
  const { error } = await ctx.supabase.from("goods_groups").delete().eq("id", id).eq("location_id", ctx.locationId);
  return error ? fail("Kunne ikke slette varegruppen.") : done("Varegruppen er slettet.");
}
