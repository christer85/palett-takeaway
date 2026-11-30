import Link from "next/link";
import { Card, CardTitle } from "@/components/ui/Card";
import { WEEKDAYS, type OpeningHour } from "@/lib/opening";
import { osloParts } from "@/lib/format";
import { cn } from "@/components/ui/cn";

const ISO: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

export function HoursCard({ hours, lang }: { hours: OpeningHour[]; lang: "nb" | "en" }) {
  const today = ISO[osloParts(new Date()).weekday];
  const nb = lang === "nb";
  return (
    <Card>
      <div className="flex items-center justify-between">
        <CardTitle>{nb ? "Åpningstider" : "Opening hours"}</CardTitle>
        <Link href="/innstillinger/butikk#apningstider" className="text-sm font-medium text-accent hover:underline">
          {nb ? "Endre" : "Edit"}
        </Link>
      </div>
      <dl className="mt-4 space-y-1.5 text-sm">
        {[1, 2, 3, 4, 5, 6, 7].map((wd) => {
          const h = hours.find((x) => x.weekday === wd);
          const closed = !h || h.is_closed;
          return (
            <div key={wd} className={cn("flex justify-between rounded-lg px-2 py-1", wd === today && "bg-card-muted font-medium")}>
              <dt className="capitalize text-ink">{WEEKDAYS[lang][wd - 1]}</dt>
              <dd className={cn("tabular", closed ? "text-muted" : "text-ink")}>
                {closed ? (nb ? "Stengt" : "Closed") : `${h!.opens_at!.slice(0, 5)}–${h!.closes_at!.slice(0, 5)}`}
              </dd>
            </div>
          );
        })}
      </dl>
    </Card>
  );
}
