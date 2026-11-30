import { formatKr } from "@/lib/format";
import { Card } from "@/components/ui/Card";

type Figures = { sales: number; orders: number; average: number; waiting: number };

export function KeyFigures({ figures, lang }: { figures: Figures; lang: "nb" | "en" }) {
  const nb = lang === "nb";
  const items = [
    { label: nb ? "Salg i dag" : "Sales today", value: formatKr(figures.sales) },
    { label: nb ? "Ordrer" : "Orders", value: String(figures.orders) },
    { label: nb ? "Snitt per ordre" : "Average per order", value: formatKr(figures.average) },
    { label: nb ? "Ordrer som venter" : "Orders waiting", value: String(figures.waiting), highlight: figures.waiting > 0 },
  ];
  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {items.map((i) => (
          <Card key={i.label} className="p-5">
            <p className="text-[13px] text-muted">{i.label}</p>
            <p className={`mt-1.5 text-2xl font-semibold tracking-tight tabular ${i.highlight ? "text-warn-fg" : "text-ink"}`}>{i.value}</p>
          </Card>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">{nb ? "Salg er inkl. mva., uten tips." : "Sales include VAT, excluding tips."}</p>
    </div>
  );
}
