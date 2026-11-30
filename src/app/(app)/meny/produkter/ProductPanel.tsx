"use client";

import { useRef, useState, useTransition } from "react";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import type { Menu, MenuProduct } from "@/lib/data/menu";
import { formatBp, formatKr, oreToInput, parseKr } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import { Sheet } from "@/components/ui/Sheet";
import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/Switch";
import { Modal } from "@/components/ui/Modal";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { TimeSelect } from "@/components/forms/TimeSelect";
import { useShell } from "@/components/shell/ShellProvider";
import { deleteProduct, saveProduct } from "../actions";
import { AllergenChips } from "@/components/menu/AllergenChips";
import { NUTRIENTS, type Nutrition } from "@/lib/allergens";
import { ikDate } from "@/lib/ik";

const TYPES = ["image/png", "image/jpeg", "image/webp"];

function Label({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-ink">
      {children}
    </label>
  );
}

function Chip({ checked, onChange, children, disabled }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode; disabled?: boolean }) {
  return (
    <label
      className={cn(
        "inline-flex h-9 cursor-pointer items-center gap-2 rounded-xl border px-3 text-sm transition-colors",
        checked ? "border-accent bg-ok-bg text-ok-fg" : "border-line bg-card text-muted hover:text-ink",
        disabled && "cursor-not-allowed opacity-60",
      )}
    >
      <input type="checkbox" className="sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} disabled={disabled} />
      {children}
    </label>
  );
}

export function ProductPanel({
  product,
  defaultCategoryId,
  menu,
  canEdit,
  onClose,
  onSaved,
}: {
  product: MenuProduct | null;
  defaultCategoryId: string;
  menu: Menu;
  canEdit: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { location } = useShell();
  const [pending, start] = useTransition();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const [v, setV] = useState(() => ({
    name: product?.name ?? "",
    description: product?.description ?? "",
    price: product ? oreToInput(product.price_ore) : "",
    category_id: product?.category_id ?? defaultCategoryId,
    goods_group_id: (product ? product.goods_group_id : (menu.goodsGroups[0]?.id ?? null)) as string | null,
    image_url: product?.image_url ?? null,
    sell_pos: product?.sell_pos ?? true,
    sell_online: product?.sell_online ?? true,
    allow_pickup: product?.allow_pickup ?? true,
    allow_delivery: product?.allow_delivery ?? true,
    limited: !!product?.available_from,
    available_from: product?.available_from?.slice(0, 5) ?? "10:00",
    available_to: product?.available_to?.slice(0, 5) ?? "15:00",
    is_sold_out: product?.is_sold_out ?? false,
    is_active: product?.is_active ?? true,
    option_group_ids: product ? menu.productOptionGroups.filter((l) => l.product_id === product.id).map((l) => l.option_group_id) : [],
    allergens: (product?.allergens ?? null) as string[] | null,
    may_contain: product?.may_contain ?? [],
    portion: product?.portion_g ? String(product.portion_g) : "",
    nutrition: Object.fromEntries(
      NUTRIENTS.map((n) => [n.key, (product?.nutrition as Nutrition | null)?.[n.key]?.toString().replace(".", ",") ?? ""]),
    ) as Record<string, string>,
  }));
  const [showNutrition, setShowNutrition] = useState(() => !!product?.nutrition);
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => setV((s) => ({ ...s, [k]: val }));
  const dis = !canEdit || pending;
  const priceOre = parseKr(v.price);
  const group = menu.goodsGroups.find((g) => g.id === v.goods_group_id);

  async function uploadImage(file: File) {
    if (!TYPES.includes(file.type)) return setError("Bruk PNG, JPG eller WebP.");
    if (file.size > 5 * 1024 * 1024) return setError("Bildet kan være maks 5 MB.");
    setUploading(true);
    setError(null);
    const supabase = createClient();
    const path = `${location.id}/${crypto.randomUUID()}.${file.type.split("/")[1].replace("jpeg", "jpg")}`;
    const { error } = await supabase.storage.from("product-images").upload(path, file, { contentType: file.type });
    setUploading(false);
    if (error) return setError("Opplastingen feilet. Prøv igjen.");
    set("image_url", supabase.storage.from("product-images").getPublicUrl(path).data.publicUrl);
  }

  function save() {
    setError(null);
    if (!v.name.trim()) return setError("Produktet må ha et navn.");
    if (priceOre === null) return setError("Skriv inn en gyldig pris, f.eks. 149 eller 149,50.");
    const nutrition: Nutrition = {};
    for (const n of NUTRIENTS) {
      const raw = v.nutrition[n.key]?.trim().replace(",", ".");
      if (!raw) continue;
      const num = Number(raw);
      if (!Number.isFinite(num) || num < 0) return setError(`Ugyldig verdi for ${n.label.replace(/^– /, "")}.`);
      nutrition[n.key] = num;
    }
    const portion = v.portion.trim() ? Number(v.portion.trim()) : null;
    if (portion !== null && (!Number.isInteger(portion) || portion <= 0)) return setError("Porsjonsvekt må være et helt antall gram.");
    start(async () => {
      const res = await saveProduct({
        id: product?.id,
        category_id: v.category_id,
        goods_group_id: v.goods_group_id,
        name: v.name,
        description: v.description,
        price_ore: priceOre,
        image_url: v.image_url,
        sell_pos: v.sell_pos,
        sell_online: v.sell_online,
        allow_pickup: v.allow_pickup,
        allow_delivery: v.allow_delivery,
        available_from: v.limited ? v.available_from : null,
        available_to: v.limited ? v.available_to : null,
        is_sold_out: v.is_sold_out,
        is_active: v.is_active,
        option_group_ids: v.option_group_ids,
        allergens: v.allergens,
        may_contain: v.may_contain,
        nutrition: Object.keys(nutrition).length ? nutrition : null,
        portion_g: portion,
      });
      if (!res.ok) return setError(res.message ?? "Kunne ikke lagre.");
      toast(res.message ?? "Lagret.");
      onSaved();
    });
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={product ? product.name : "Nytt produkt"}
      subtitle={product ? formatKr(product.price_ore) : "Legg til en rett eller drikke i menyen"}
      footer={
        canEdit ? (
          <>
            {product && (
              <Button variant="ghost" className="text-crit-fg" onClick={() => setConfirmDelete(true)} disabled={dis}>
                <Trash2 className="size-4" />
                Slett
              </Button>
            )}
            {error && <p role="alert" className="text-sm text-crit-fg">{error}</p>}
            <div className="ml-auto flex gap-2">
              <Button onClick={onClose}>Avbryt</Button>
              <Button variant="primary" onClick={save} disabled={dis || uploading}>
                {pending && <Loader2 className="size-4 animate-spin" />}
                {product ? "Lagre" : "Legg til"}
              </Button>
            </div>
          </>
        ) : (
          <p className="text-sm text-muted">Du kan se, men ikke endre menyen.</p>
        )
      }
    >
      <div className="space-y-6">
        {/* Bilde */}
        <div className="flex items-center gap-4">
          <div className="flex size-24 items-center justify-center overflow-hidden rounded-2xl border border-dashed border-line bg-card-muted">
            {v.image_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={v.image_url} alt="" className="size-full object-cover" />
            ) : (
              <ImagePlus className="size-6 text-muted" strokeWidth={1.5} />
            )}
          </div>
          <div className="space-y-1.5">
            <input ref={fileRef} type="file" accept={TYPES.join(",")} className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadImage(f); e.target.value = ""; }} />
            <div className="flex gap-2">
              <Button type="button" onClick={() => fileRef.current?.click()} disabled={dis || uploading}>
                {uploading ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />}
                {v.image_url ? "Bytt bilde" : "Last opp bilde"}
              </Button>
              {v.image_url && (
                <Button type="button" variant="ghost" onClick={() => set("image_url", null)} disabled={dis}>
                  Fjern
                </Button>
              )}
            </div>
            <p className="text-[12px] text-muted">PNG, JPG eller WebP, maks 5 MB.</p>
          </div>
        </div>

        <div>
          <Label htmlFor="p-name">Navn</Label>
          <input id="p-name" className={inputClass} value={v.name} onChange={(e) => set("name", e.target.value)} disabled={dis} maxLength={80} autoFocus={!product} />
        </div>
        <div>
          <Label htmlFor="p-desc">Beskrivelse</Label>
          <textarea
            id="p-desc"
            rows={3}
            className={cn(inputClass, "h-auto resize-none py-2.5")}
            value={v.description}
            onChange={(e) => set("description", e.target.value)}
            disabled={dis}
            placeholder="Ingredienser, allergener eller en kort fristende tekst"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="p-price">Pris</Label>
            <div className="relative">
              <input
                id="p-price"
                inputMode="decimal"
                className={cn(inputClass, "pr-10 tabular", v.price && priceOre === null && "border-crit-fg")}
                value={v.price}
                onChange={(e) => set("price", e.target.value)}
                disabled={dis}
                placeholder="149"
              />
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted">kr</span>
            </div>
          </div>
          <div>
            <Label htmlFor="p-cat">Kategori</Label>
            <select id="p-cat" className={inputClass} value={v.category_id} onChange={(e) => set("category_id", e.target.value)} disabled={dis}>
              {menu.categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <Label htmlFor="p-group">Varegruppe</Label>
          <select id="p-group" className={inputClass} value={v.goods_group_id ?? ""} onChange={(e) => set("goods_group_id", e.target.value || null)} disabled={dis}>
            <option value="">Ingen varegruppe</option>
            {menu.goodsGroups.map((g) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </select>
          {group && (
            <p className="mt-1 text-[13px] text-muted">
              Mva: ta med {formatBp(group.vat_takeaway_bp)} · spis her {formatBp(group.vat_eat_in_bp)} · levering {formatBp(group.vat_delivery_bp)}
            </p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium text-ink">Selges i</legend>
            <div className="flex gap-2">
              <Chip checked={v.sell_pos} onChange={(x) => set("sell_pos", x)} disabled={dis}>Kasse</Chip>
              <Chip checked={v.sell_online} onChange={(x) => set("sell_online", x)} disabled={dis}>Nett</Chip>
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium text-ink">Kan bestilles for</legend>
            <div className="flex gap-2">
              <Chip checked={v.allow_pickup} onChange={(x) => set("allow_pickup", x)} disabled={dis}>Henting</Chip>
              <Chip checked={v.allow_delivery} onChange={(x) => set("allow_delivery", x)} disabled={dis}>Levering</Chip>
            </div>
          </fieldset>
        </div>

        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-ink">Tilgjengelig</legend>
          <div className="flex flex-wrap items-center gap-2">
            <Chip checked={!v.limited} onChange={() => set("limited", false)} disabled={dis}>Alle tider</Chip>
            <Chip checked={v.limited} onChange={() => set("limited", true)} disabled={dis}>Tidsrom</Chip>
            {v.limited && (
              <span className="flex items-center gap-2">
                <TimeSelect value={v.available_from} onChange={(x) => set("available_from", x)} label="Fra" disabled={dis} />
                <span className="text-muted">–</span>
                <TimeSelect value={v.available_to} onChange={(x) => set("available_to", x)} label="Til" disabled={dis} />
              </span>
            )}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-ink">Tilvalg og varianter</legend>
          {menu.optionGroups.length === 0 ? (
            <p className="text-sm text-muted">Ingen tilvalgsgrupper ennå. Lag dem under «Tilvalg og varianter».</p>
          ) : (
            <ul className="divide-y divide-line rounded-2xl border border-line">
              {menu.optionGroups.map((g) => {
                const on = v.option_group_ids.includes(g.id);
                const prices = g.options.map((o) => o.price_delta_ore);
                const max = Math.max(0, ...prices);
                return (
                  <li key={g.id}>
                    <label className="flex cursor-pointer items-center gap-3 px-4 py-3">
                      <input
                        type="checkbox"
                        checked={on}
                        disabled={dis}
                        onChange={(e) => set("option_group_ids", e.target.checked ? [...v.option_group_ids, g.id] : v.option_group_ids.filter((x) => x !== g.id))}
                        className="size-4 accent-[var(--accent)]"
                      />
                      <span className="flex-1">
                        <span className="block text-sm font-medium text-ink">{g.name}</span>
                        <span className="block text-[12px] text-muted">
                          {g.options.map((o) => o.name).join(", ")}
                          {max > 0 && ` · opptil +${formatKr(max)}`}
                        </span>
                      </span>
                      <span className="text-[12px] text-muted">{g.min_select > 0 ? "Påkrevd" : "Valgfritt"}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </fieldset>

        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-ink">Allergener</legend>
          <div className="space-y-3 rounded-2xl border border-line p-4">
            <div className="flex flex-wrap gap-2">
              <Chip checked={v.allergens === null} onChange={() => set("allergens", null)} disabled={dis}>Ikke registrert</Chip>
              <Chip checked={v.allergens !== null && v.allergens.length === 0} onChange={() => setV((s) => ({ ...s, allergens: [], may_contain: s.may_contain }))} disabled={dis}>Ingen allergener</Chip>
              <Chip checked={v.allergens !== null && v.allergens.length > 0} onChange={() => set("allergens", v.allergens?.length ? v.allergens : [])} disabled={dis}>Inneholder allergener</Chip>
            </div>
            {v.allergens !== null && (
              <>
                <div>
                  <p className="mb-1.5 text-[13px] font-medium text-ink">Inneholder</p>
                  <AllergenChips value={v.allergens} onChange={(x) => setV((s) => ({ ...s, allergens: x, may_contain: s.may_contain.filter((m) => !x.includes(m)) }))} disabled={dis} />
                </div>
                <div>
                  <p className="mb-1.5 text-[13px] font-medium text-ink">Kan inneholde spor av</p>
                  <AllergenChips value={v.may_contain} onChange={(x) => set("may_contain", x)} disabled={dis} tone="warn" exclude={v.allergens} size="sm" />
                </div>
              </>
            )}
            <p className="text-[12px] text-muted">
              {v.allergens === null
                ? "Produktet vises som «ikke registrert» i allergenoversikten."
                : product?.allergens_checked_at
                  ? `Sist kontrollert ${ikDate(product.allergens_checked_at)}. Endringer lagres med dagens dato.`
                  : "Lagres med dagens dato som kontrolldato."}
              {" "}Allergener i tilvalg registreres på hvert valg under «Tilvalg og varianter».
            </p>
          </div>
        </fieldset>

        <fieldset>
          <div className="mb-1.5 flex items-center justify-between">
            <legend className="text-sm font-medium text-ink">Næringsinnhold</legend>
            {!showNutrition && (
              <button type="button" className="text-[13px] font-medium text-accent hover:underline disabled:opacity-50" onClick={() => setShowNutrition(true)} disabled={dis}>
                Legg til
              </button>
            )}
          </div>
          {showNutrition ? (
            <div className="rounded-2xl border border-line p-4">
              <p className="mb-3 text-[12px] text-muted">Frivillig. Oppgi verdier per 100 g. Med porsjonsvekt regnes også verdi per porsjon ut.</p>
              <div className="mb-3 flex items-center gap-3">
                <label htmlFor="portion" className="w-40 text-sm text-ink">Porsjonsvekt</label>
                <div className="relative w-28">
                  <input id="portion" inputMode="numeric" className={cn(inputClass, "pr-8 tabular")} value={v.portion} onChange={(e) => set("portion", e.target.value.replace(/[^0-9]/g, ""))} disabled={dis} placeholder="—" />
                  <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted">g</span>
                </div>
              </div>
              <div className="divide-y divide-line">
                {NUTRIENTS.map((n) => (
                  <div key={n.key} className="flex items-center gap-3 py-1.5">
                    <label htmlFor={`n-${n.key}`} className={cn("w-40 text-sm", n.label.startsWith("–") ? "pl-3 text-muted" : "text-ink")}>
                      {n.label}
                    </label>
                    <div className="relative w-28">
                      <input
                        id={`n-${n.key}`}
                        inputMode="decimal"
                        className={cn(inputClass, "h-9 pr-11 tabular")}
                        value={v.nutrition[n.key]}
                        onChange={(e) => set("nutrition", { ...v.nutrition, [n.key]: e.target.value })}
                        disabled={dis}
                        placeholder="—"
                      />
                      <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[12px] text-muted">{n.unit}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted">Ikke registrert. Næringsdeklarasjon er frivillig for mat som selges uemballert.</p>
          )}
        </fieldset>

        <div className="space-y-3 rounded-2xl bg-card-muted p-4">
          <Switch checked={v.is_sold_out} onChange={(x) => set("is_sold_out", x)} disabled={dis} label="Utsolgt" description="Vises, men kan ikke bestilles før du slår det av igjen." />
          <Switch checked={v.is_active} onChange={(x) => set("is_active", x)} disabled={dis} label="Vis i menyen" description="Skjulte produkter beholdes, men vises ikke for gjester." />
        </div>
      </div>

      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Slette produktet?">
        <p className="text-sm text-muted">«{product?.name}» fjernes fra menyen. Tidligere ordrer beholder navnet og prisen.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={() => setConfirmDelete(false)}>Avbryt</Button>
          <Button
            variant="primary"
            className="bg-crit-fg hover:bg-crit-fg/90"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await deleteProduct(product!.id);
                if (!res.ok) return setError(res.message ?? "Kunne ikke slette.");
                toast("Produktet er slettet.");
                onSaved();
              })
            }
          >
            Slett
          </Button>
        </div>
      </Modal>
    </Sheet>
  );
}
