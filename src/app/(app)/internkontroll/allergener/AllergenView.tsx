"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Search, Wheat } from "lucide-react";
import { PageHeader } from "@/components/shell/PageHeader";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { PrintButton } from "@/components/ik/PrintButton";
import {
  ALLERGENS,
  ALLERGEN_LABEL,
  NUTRIENTS,
  type AllergenCode,
  type Nutrition,
} from "@/lib/allergens";
import { ikDate } from "@/lib/ik";

export type AllergenRow = {
  id: string;
  name: string;
  categoryId: string;
  allergens: string[] | null;
  mayContain: string[];
  options: { name: string; group: string; allergens: string[] }[];
  nutrition: Nutrition | null;
  portionG: number | null;
  checkedAt: string | null;
};

type Tab = "allergener" | "naering";

const fmt = (n: number) =>
  n.toLocaleString("nb-NO", { maximumFractionDigits: 1 });

export function AllergenView({
  crumbs,
  rows,
  categories,
  storeName,
  canEdit,
}: {
  crumbs: string[];
  rows: AllergenRow[];
  categories: { id: string; name: string }[];
  storeName: string;
  canEdit: boolean;
}) {
  const [tab, setTab] = useState<Tab>("allergener");
  const [category, setCategory] = useState("alle");
  const [query, setQuery] = useState("");
  const [avoid, setAvoid] = useState<string[]>([]);

  const missing = rows.filter((r) => r.allergens === null);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (category !== "alle" && r.categoryId !== category) return false;
      if (q && !r.name.toLowerCase().includes(q)) return false;
      // «Tåler ikke»: skjul retter som inneholder (eller kan inneholde) valgte allergener, og uregistrerte
      if (
        avoid.length &&
        (r.allergens === null ||
          avoid.some(
            (a) => r.allergens!.includes(a) || r.mayContain.includes(a),
          ))
      )
        return false;
      return true;
    });
  }, [rows, category, query, avoid]);

  const byCategory = categories
    .map((c) => ({ ...c, rows: filtered.filter((r) => r.categoryId === c.id) }))
    .filter((c) => c.rows.length > 0);
  const withNutrition = rows.filter((r) => r.nutrition).length;

  return (
    <>
      <PageHeader crumbs={crumbs} actions={<PrintButton />} />
      <div className="space-y-4 p-4 sm:p-6 lg:p-8">
        {/* Tittel for utskrift */}
        <div className="hidden print:block">
          <h1 className="text-xl font-semibold">
            {tab === "allergener" ? "Allergenoversikt" : "Næringsinnhold"} –{" "}
            {storeName}
          </h1>
          <p className="text-sm">
            Utskrevet {ikDate(new Date().toISOString())}. ● = inneholder, (●) =
            kan inneholde spor av.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2" data-print-hide>
          <div className="inline-flex rounded-xl border border-line bg-card p-0.5">
            {(["allergener", "naering"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={cn(
                  "h-8 rounded-lg px-3 text-sm font-medium",
                  tab === t ? "bg-ink text-card" : "text-muted hover:text-ink",
                )}
              >
                {t === "allergener" ? "Allergener" : "Næringsinnhold"}
              </button>
            ))}
          </div>
          <select
            className={cn(inputClass, "h-9 w-auto")}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Kategori"
          >
            <option value="alle">Alle kategorier</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <div className="relative min-w-48 flex-1 sm:max-w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
            <input
              className={cn(inputClass, "h-9 pl-9")}
              placeholder="Søk etter rett"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        {missing.length > 0 && tab === "allergener" && (
          <div>
            <Card className="border-crit-fg/40 bg-crit-bg p-4">
              <div className="flex gap-3">
                <AlertTriangle className="mt-0.5 size-5 shrink-0 text-crit-fg" />
                <div className="text-sm text-crit-fg">
                  <p className="font-semibold">
                    {missing.length} av {rows.length} retter mangler
                    allergeninformasjon
                  </p>
                  <p className="mt-1">
                    En rett uten registrerte allergener er ikke trygg for en
                    gjest med allergi. Svar «vet ikke», og ikke anbefal den.
                  </p>
                  <p className="mt-1" data-print-hide>
                    {missing.slice(0, 8).map((r, i) => (
                      <span key={r.id}>
                        {i > 0 && ", "}
                        {canEdit ? (
                          <Link
                            href={`/meny/produkter?produkt=${r.id}`}
                            className="underline"
                          >
                            {r.name}
                          </Link>
                        ) : (
                          r.name
                        )}
                      </span>
                    ))}
                    {missing.length > 8 && ` og ${missing.length - 8} til`}
                  </p>
                  {!canEdit && (
                    <p className="mt-1">
                      Si fra til en leder. Gjester skal få riktig
                      allergeninformasjon før de bestiller.
                    </p>
                  )}
                </div>
              </div>
            </Card>
          </div>
        )}

        {tab === "allergener" && (
          <div data-print-hide>
            <Card className="p-4">
              <p className="mb-2 text-sm font-medium text-ink">
                Gjesten tåler ikke …
              </p>
              {missing.length > 0 && (
                <p className="mb-3 flex gap-2 rounded-xl bg-crit-bg px-3 py-2 text-[13px] text-crit-fg" role="alert">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                  <span>
                    <strong>{missing.length} {missing.length === 1 ? "rett mangler" : "retter mangler"} allergeninformasjon og vises aldri her.</strong>{" "}
                    En rett med manglende informasjon er ikke trygg – heller ikke om den ikke står i listen under.
                  </span>
                </p>
              )}
              <div className="flex flex-wrap gap-1.5">
                {ALLERGENS.map((a) => {
                  const on = avoid.includes(a.code);
                  return (
                    <button
                      key={a.code}
                      type="button"
                      title={a.label}
                      onClick={() =>
                        setAvoid(
                          on
                            ? avoid.filter((x) => x !== a.code)
                            : [...avoid, a.code],
                        )
                      }
                      className={cn(
                        "h-8 rounded-lg border px-2.5 text-[13px]",
                        on
                          ? "border-crit-fg/40 bg-crit-bg font-medium text-crit-fg"
                          : "border-line bg-card text-muted hover:text-ink",
                      )}
                    >
                      {a.short}
                    </button>
                  );
                })}
                {avoid.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setAvoid([])}
                    className="h-8 px-2 text-[13px] font-medium text-accent hover:underline"
                  >
                    Nullstill
                  </button>
                )}
              </div>
              {avoid.length > 0 && (
                <p className="mt-2 text-[12px] text-muted">
                  Viser {filtered.length} retter uten{" "}
                  {avoid
                    .map((a) => ALLERGEN_LABEL[a as AllergenCode].toLowerCase())
                    .join(", ")}{" "}
                  (heller ikke spor). Sjekk alltid tilvalgene.
                </p>
              )}
            </Card>
          </div>
        )}

        {rows.length === 0 ? (
          <Card className="p-0">
            <EmptyState
              icon={Wheat}
              title="Ingen aktive retter"
              text="Legg til produkter under Meny → Produkter."
            />
          </Card>
        ) : byCategory.length === 0 ? (
          <Card className="p-6 text-center text-sm text-muted">
            {avoid.length > 0 && missing.length === rows.length
              ? "Ingen retter har registrert allergeninformasjon ennå. Ingen retter kan anbefales."
              : "Ingen retter passer filteret."}
          </Card>
        ) : tab === "allergener" ? (
          <AllergenMatrix groups={byCategory} canEdit={canEdit} />
        ) : (
          <NutritionTable
            groups={byCategory}
            withNutrition={withNutrition}
            total={rows.length}
          />
        )}

        <p className="text-[12px] text-muted">
          Allergenene registreres på hvert produkt og tilvalg under Meny →
          Produkter. Oversikten følger matinformasjonsforskriften (14
          allergener).
        </p>
      </div>
    </>
  );
}

function AllergenMatrix({
  groups,
  canEdit,
}: {
  groups: { id: string; name: string; rows: AllergenRow[] }[];
  canEdit: boolean;
}) {
  return (
    <Card className="overflow-x-auto p-0 print:overflow-visible print:border-0 print:shadow-none">
      <table className="w-full border-collapse text-[13px] print:text-[10px]">
        <thead>
          <tr className="border-b border-line">
            <th className="sticky left-0 z-10 bg-card px-3 py-2 text-left font-medium text-muted">
              Rett
            </th>
            {ALLERGENS.map((a) => (
              <th
                key={a.code}
                title={a.label}
                className="h-28 w-8 px-0.5 align-bottom font-medium text-muted print:h-20"
              >
                <span className="inline-block whitespace-nowrap [writing-mode:vertical-rl] rotate-180">
                  {a.short}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {groups.map((g) => (
            <Group key={g.id} name={g.name}>
              {g.rows.map((r) => (
                <tr
                  key={r.id}
                  className="border-b border-line last:border-0 print:break-inside-avoid"
                >
                  <td className="sticky left-0 z-10 bg-card px-3 py-2">
                    <div className="flex items-center gap-2">
                      {canEdit ? (
                        <Link
                          href={`/meny/produkter?produkt=${r.id}`}
                          className="font-medium text-ink hover:underline print:no-underline"
                        >
                          {r.name}
                        </Link>
                      ) : (
                        <span className="font-medium text-ink">{r.name}</span>
                      )}
                      {r.allergens === null && (
                        <Badge tone="crit">Ikke registrert – ikke trygg</Badge>
                      )}
                      {r.allergens?.length === 0 &&
                        r.mayContain.length === 0 && (
                          <span className="text-[12px] text-ok-fg">Ingen</span>
                        )}
                    </div>
                    {r.options.length > 0 && (
                      <p className="mt-0.5 text-[12px] text-muted">
                        Tilvalg:{" "}
                        {r.options
                          .map(
                            (o) =>
                              `${o.name} (${o.allergens.map((a) => ALLERGEN_LABEL[a as AllergenCode]).join(", ")})`,
                          )
                          .join(" · ")}
                      </p>
                    )}
                  </td>
                  {ALLERGENS.map((a) => {
                    const has = r.allergens?.includes(a.code);
                    const trace = r.mayContain.includes(a.code);
                    const opt = r.options.some((o) =>
                      o.allergens.includes(a.code),
                    );
                    return (
                      <td key={a.code} className="px-0.5 py-2 text-center">
                        {r.allergens === null ? (
                          <span className="text-muted">?</span>
                        ) : has ? (
                          <span
                            className="inline-block size-2.5 rounded-full bg-crit-fg"
                            title={`Inneholder ${a.short.toLowerCase()}`}
                          />
                        ) : trace ? (
                          <span
                            className="inline-block size-2.5 rounded-full border-2 border-warn-fg"
                            title={`Kan inneholde spor av ${a.short.toLowerCase()}`}
                          />
                        ) : opt ? (
                          <span
                            className="text-[11px] font-medium text-muted"
                            title="Finnes i et tilvalg"
                          >
                            T
                          </span>
                        ) : null}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </Group>
          ))}
        </tbody>
      </table>
      <div className="flex flex-wrap gap-4 border-t border-line px-3 py-2 text-[12px] text-muted">
        <span className="flex items-center gap-1.5">
          <span className="inline-block size-2.5 rounded-full bg-crit-fg" />{" "}
          Inneholder
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block size-2.5 rounded-full border-2 border-warn-fg" />{" "}
          Kan inneholde spor av
        </span>
        <span className="flex items-center gap-1.5">
          <span className="font-medium">T</span> Bare i et tilvalg
        </span>
        <span className="flex items-center gap-1.5">
          <span>?</span> Ikke registrert
        </span>
      </div>
    </Card>
  );
}

function Group({
  name,
  children,
}: {
  name: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <tr className="bg-card-muted">
        <td
          colSpan={ALLERGENS.length + 1}
          className="sticky left-0 px-3 py-1.5 text-[12px] font-semibold tracking-wide text-muted uppercase"
        >
          {name}
        </td>
      </tr>
      {children}
    </>
  );
}

function NutritionTable({
  groups,
  withNutrition,
  total,
}: {
  groups: { id: string; name: string; rows: AllergenRow[] }[];
  withNutrition: number;
  total: number;
}) {
  const cols = NUTRIENTS.filter((n) => n.key !== "energy_kj");
  return (
    <>
      <p className="text-sm text-muted" data-print-hide>
        {withNutrition} av {total} retter har næringsinnhold registrert. Verdier
        per 100 g
        {withNutrition ? ", og per porsjon der porsjonsvekt er oppgitt" : ""}.
      </p>
      <Card className="overflow-x-auto p-0 print:overflow-visible print:border-0 print:shadow-none">
        <table className="w-full border-collapse text-[13px] print:text-[10px]">
          <thead>
            <tr className="border-b border-line text-right text-[12px] text-muted">
              <th className="sticky left-0 z-10 bg-card px-3 py-2 text-left font-medium">
                Rett
              </th>
              <th className="px-2 py-2 font-medium">Porsjon</th>
              <th className="px-2 py-2 font-medium">Energi</th>
              {cols.slice(1).map((n) => (
                <th key={n.key} className="px-2 py-2 font-medium">
                  {n.label.replace(/^– hvorav /, "herav ")}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => (
              <Group key={g.id} name={g.name}>
                {g.rows.map((r) => {
                  const n = r.nutrition;
                  const per = r.portionG ? r.portionG / 100 : null;
                  return (
                    <tr
                      key={r.id}
                      className="border-b border-line text-right tabular last:border-0 print:break-inside-avoid"
                    >
                      <td className="sticky left-0 z-10 bg-card px-3 py-2 text-left font-medium text-ink">
                        {r.name}
                      </td>
                      {!n ? (
                        <td
                          colSpan={cols.length + 1}
                          className="px-2 py-2 text-left text-[12px] text-muted"
                        >
                          Ikke registrert
                        </td>
                      ) : (
                        <>
                          <td className="px-2 py-2 text-muted">
                            {r.portionG ? `${r.portionG} g` : "–"}
                          </td>
                          <td className="px-2 py-2 whitespace-nowrap">
                            {n.energy_kcal !== undefined
                              ? `${fmt(n.energy_kcal)} kcal`
                              : n.energy_kj !== undefined
                                ? `${fmt(n.energy_kj)} kJ`
                                : "–"}
                            {per && n.energy_kcal !== undefined && (
                              <span className="block text-[11px] text-muted">
                                {fmt(n.energy_kcal * per)} kcal/porsjon
                              </span>
                            )}
                          </td>
                          {cols.slice(1).map((c) => (
                            <td key={c.key} className="px-2 py-2">
                              {n[c.key] !== undefined
                                ? `${fmt(n[c.key]!)} g`
                                : "–"}
                              {per && n[c.key] !== undefined && (
                                <span className="block text-[11px] text-muted">
                                  {fmt(n[c.key]! * per)} g
                                </span>
                              )}
                            </td>
                          ))}
                        </>
                      )}
                    </tr>
                  );
                })}
              </Group>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
