// De 14 allergenene som skal oppgis etter matinformasjonsforskriften (EU 1169/2011)
export const ALLERGENS = [
  { code: "gluten", label: "Gluten (hvete, rug, bygg, havre)", short: "Gluten" },
  { code: "skalldyr", label: "Skalldyr", short: "Skalldyr" },
  { code: "egg", label: "Egg", short: "Egg" },
  { code: "fisk", label: "Fisk", short: "Fisk" },
  { code: "peanotter", label: "Peanøtter", short: "Peanøtt" },
  { code: "soya", label: "Soya", short: "Soya" },
  { code: "melk", label: "Melk (inkl. laktose)", short: "Melk" },
  { code: "notter", label: "Nøtter (mandel, hasselnøtt, valnøtt m.fl.)", short: "Nøtter" },
  { code: "selleri", label: "Selleri", short: "Selleri" },
  { code: "sennep", label: "Sennep", short: "Sennep" },
  { code: "sesam", label: "Sesamfrø", short: "Sesam" },
  { code: "sulfitt", label: "Svoveldioksid og sulfitt", short: "Sulfitt" },
  { code: "lupin", label: "Lupin", short: "Lupin" },
  { code: "blotdyr", label: "Bløtdyr", short: "Bløtdyr" },
] as const;

export type AllergenCode = (typeof ALLERGENS)[number]["code"];
export const ALLERGEN_LABEL = Object.fromEntries(ALLERGENS.map((a) => [a.code, a.short])) as Record<AllergenCode, string>;

/** Næringsinnhold per 100 g (de sju obligatoriske verdiene + fiber) */
export const NUTRIENTS = [
  { key: "energy_kj", label: "Energi", unit: "kJ" },
  { key: "energy_kcal", label: "Energi", unit: "kcal" },
  { key: "fat", label: "Fett", unit: "g" },
  { key: "saturated_fat", label: "– hvorav mettede fettsyrer", unit: "g" },
  { key: "carbs", label: "Karbohydrat", unit: "g" },
  { key: "sugars", label: "– hvorav sukkerarter", unit: "g" },
  { key: "fiber", label: "Kostfiber", unit: "g" },
  { key: "protein", label: "Protein", unit: "g" },
  { key: "salt", label: "Salt", unit: "g" },
] as const;
export type NutrientKey = (typeof NUTRIENTS)[number]["key"];
export type Nutrition = Partial<Record<NutrientKey, number>>;
