"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, X } from "lucide-react";
import { formatKr } from "@/lib/format";
import { formatHM } from "@/lib/time";
import { shortDay } from "@/lib/period";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { toast } from "@/components/ui/Toast";
import { decideExtras } from "./actions";

export type Extra = {
  id: string; employee_id: string; kind: string; pay_date: string; minutes: number | null; days: number | null;
  rate_ore: number; amount_ore: number; basis: string | null; status: string;
};

const LABEL: Record<string, string> = {
  helligdag_fri: "Fri med lønn på rød dag",
  sykepenger: "Sykepenger, arbeidsgiverperioden",
  omsorgspenger: "Sykt barn",
};
const STATUS: Record<string, [string, "warn" | "ok" | "off" | "crit"]> = {
  forslag: ["Forslag", "warn"], godkjent: ["Godkjent", "ok"], avvist: ["Avvist", "off"], overfort: ["Overført", "off"],
};

/** Forslag til fri med lønn (2013), sykepenger og sykt barn. Leder godkjenner eller avviser før lønnseksport. */
export function ExtrasPanel({ extras, names }: { extras: Extra[]; names: Record<string, string> }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  if (!extras.length) return null;
  const open = extras.filter((x) => x.status === "forslag");
  const decide = (ids: string[], status: "godkjent" | "avvist" | "forslag", key: string) => {
    setBusy(key);
    start(async () => {
      const r = await decideExtras(ids, status);
      toast(r.message ?? "", r.ok ? "ok" : "error");
      setBusy(null);
      router.refresh();
    });
  };

  return (
    <Card className="p-0">
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-5 py-4">
        <div className="min-w-0 flex-1">
          <CardTitle>Fri med lønn og sykdom</CardTitle>
          <p className="mt-0.5 text-[13px] text-muted">Beregnet automatisk for timelønnede. Sjekk og godkjenn før eksport. Avviste forslag kommer ikke tilbake.</p>
        </div>
        {open.length > 0 && (
          <Button variant="primary" disabled={pending} onClick={() => decide(open.map((x) => x.id), "godkjent", "all")}>
            {busy === "all" ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} Godkjenn alle ({open.length})
          </Button>
        )}
      </div>
      <ul className="divide-y divide-line">
        {extras.map((x) => (
          <li key={x.id} className="flex flex-wrap items-start gap-3 px-5 py-3 text-sm">
            <div className="min-w-0 flex-1">
              <p className="font-medium text-ink">
                {names[x.employee_id] ?? "Ukjent"} · <span className="capitalize">{shortDay(x.pay_date)}</span> · {LABEL[x.kind] ?? x.kind}
              </p>
              <p className="text-[12px] text-muted">
                {x.minutes !== null ? `${formatHM(x.minutes)} t` : `${x.days ?? 1} dag`} · {formatKr(x.amount_ore)}
                {x.basis && ` · ${x.basis}`}
              </p>
            </div>
            <Badge tone={STATUS[x.status]?.[1] ?? "off"}>{STATUS[x.status]?.[0] ?? x.status}</Badge>
            {x.status === "forslag" && (
              <span className="flex gap-1.5">
                <Button className="h-8 px-2.5" disabled={pending} onClick={() => decide([x.id], "avvist", x.id + "a")} aria-label="Avvis"><X className="size-4" /></Button>
                <Button variant="primary" className="h-8 px-2.5" disabled={pending} onClick={() => decide([x.id], "godkjent", x.id)}><Check className="size-4" /> Godkjenn</Button>
              </span>
            )}
            {(x.status === "godkjent" || x.status === "avvist") && (
              <button type="button" className="text-[12px] text-accent hover:underline" disabled={pending} onClick={() => decide([x.id], "forslag", x.id + "u")}>Angre</button>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
