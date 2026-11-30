import Link from "next/link";
import { Check, Clock3, CircleDashed } from "lucide-react";
import type { SetupItem } from "@/lib/setup";
import { Card, CardTitle } from "@/components/ui/Card";
import { buttonClass } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { RequestSetupButton } from "./RequestSetupButton";

export function SetupCard({ items, lang, canEdit }: { items: SetupItem[]; lang: "nb" | "en"; canEdit: boolean }) {
  const done = items.filter((i) => i.state === "done").length;
  const nb = lang === "nb";

  return (
    <Card className="p-0">
      <div className="flex flex-wrap items-end justify-between gap-3 px-6 pt-6">
        <div>
          <CardTitle>{nb ? "Oppsett" : "Setup"}</CardTitle>
          <p className="mt-1 text-sm text-muted">
            {nb ? "Gjør ferdig oppsettet, så vises dagens nøkkeltall her." : "Finish setup and today's key figures will show here."}
          </p>
        </div>
        <p className="text-sm font-medium text-ink tabular">
          {done} {nb ? "av" : "of"} {items.length} {nb ? "gjort" : "done"}
        </p>
      </div>
      <div className="mx-6 mt-4 h-1.5 overflow-hidden rounded-full bg-card-muted" aria-hidden>
        <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${(done / items.length) * 100}%` }} />
      </div>

      <ul className="mt-4 divide-y divide-line border-t border-line">
        {items.map((item) => (
          <li key={item.key} className="flex items-center gap-4 px-6 py-3.5">
            <span
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-full",
                item.state === "done" && "bg-ok-bg text-ok-fg",
                item.state === "requested" && "bg-warn-bg text-warn-fg",
                item.state === "todo" && "bg-card-muted text-muted",
              )}
              aria-label={item.state === "done" ? (nb ? "Gjort" : "Done") : nb ? "Ikke gjort" : "Not done"}
            >
              {item.state === "done" ? <Check className="size-4" strokeWidth={2.5} /> : item.state === "requested" ? <Clock3 className="size-4" /> : <CircleDashed className="size-4" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium text-ink">{item.title}</span>
              <span className="block truncate text-[13px] text-muted">{item.status}</span>
            </span>
            {item.action.kind === "link" ? (
              <Link href={item.action.href} className={buttonClass("secondary", "h-8 px-3 text-[13px]")}>
                {item.action.label}
              </Link>
            ) : (
              <RequestSetupButton target={item.action.target} label={item.action.label} disabled={!canEdit} />
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
