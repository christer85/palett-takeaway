import { notFound } from "next/navigation";
import { getPrefs } from "@/lib/i18n/server";
import { getStockContext, getSuggestions, type SuggestionMethod } from "@/lib/data/stock";
import { SuggestionsView } from "./SuggestionsView";

export const metadata = { title: "Bestillingsforslag" };

export default async function SuggestionsPage({ searchParams }: { searchParams: Promise<{ metode?: string }> }) {
  const sp = await searchParams;
  const ctx = await getStockContext();
  if (!ctx.isManager) notFound();
  const { dict } = await getPrefs();
  const method: SuggestionMethod = sp.metode === "forbruk" ? "forbruk" : "minmax";
  const data = await getSuggestions(ctx, method);
  return <SuggestionsView key={method} crumbs={[dict.nav.lager, dict.nav.bestillingsforslag]} data={data} method={method} />;
}
