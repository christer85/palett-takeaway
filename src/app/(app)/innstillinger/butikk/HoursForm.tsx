"use client";

import { useActionState, useState } from "react";
import { Copy, Loader2 } from "lucide-react";
import { FormMessage } from "@/components/forms/Field";
import { TimeSelect } from "@/components/forms/TimeSelect";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { cn } from "@/components/ui/cn";
import { WEEKDAYS, type OpeningHour } from "@/lib/opening";
import { saveHours, type FormState } from "./actions";

type Day = { weekday: number; open: boolean; opens: string; closes: string };


export function HoursForm({ hours, canEdit, lang }: { hours: OpeningHour[]; canEdit: boolean; lang: "nb" | "en" }) {
  const nb = lang === "nb";
  const [state, action, pending] = useActionState<FormState, FormData>(saveHours, { ok: null });
  const [days, setDays] = useState<Day[]>(() =>
    [1, 2, 3, 4, 5, 6, 7].map((wd) => {
      const h = hours.find((x) => x.weekday === wd);
      return {
        weekday: wd,
        open: !!h && !h.is_closed,
        opens: h?.opens_at?.slice(0, 5) ?? "10:00",
        closes: h?.closes_at?.slice(0, 5) ?? "22:00",
      };
    }),
  );
  const dis = !canEdit || pending;
  const set = (wd: number, patch: Partial<Day>) => setDays((d) => d.map((x) => (x.weekday === wd ? { ...x, ...patch } : x)));
  const copyMonday = () => {
    const m = days[0];
    setDays((d) => d.map((x) => (x.weekday >= 2 && x.weekday <= 5 ? { ...x, open: m.open, opens: m.opens, closes: m.closes } : x)));
  };

  return (
    <form action={action} id="apningstider" className="scroll-mt-6">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>{nb ? "Åpningstider" : "Opening hours"}</CardTitle>
            <p className="mt-1 text-sm text-muted">
              {nb ? "Styrer statusmerket på Hjem og når gjester kan bestille." : "Controls the status on Home and when guests can order."}
            </p>
          </div>
          <Button type="button" variant="ghost" onClick={copyMonday} disabled={dis} className="text-[13px]">
            <Copy className="size-4" />
            {nb ? "Kopier mandag til hverdagene" : "Copy Monday to weekdays"}
          </Button>
        </div>

        <ul className="mt-5 divide-y divide-line">
          {days.map((d) => {
            const err = state.errors?.[`day_${d.weekday}`];
            const overnight = d.open && d.closes <= d.opens && d.closes !== d.opens;
            return (
              <li key={d.weekday} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                <label className="flex w-36 cursor-pointer items-center gap-3">
                  <input
                    type="checkbox"
                    name={`open_${d.weekday}`}
                    checked={d.open}
                    onChange={(e) => set(d.weekday, { open: e.target.checked })}
                    disabled={dis}
                    className="peer sr-only"
                  />
                  <span
                    aria-hidden
                    className={cn(
                      "relative h-5 w-9 shrink-0 rounded-full transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ring",
                      d.open ? "bg-accent" : "bg-off-bg",
                    )}
                  >
                    <span className={cn("absolute top-0.5 size-4 rounded-full bg-white shadow transition-[left]", d.open ? "left-[18px]" : "left-0.5")} />
                  </span>
                  <span className="text-sm font-medium capitalize text-ink">{WEEKDAYS[lang][d.weekday - 1]}</span>
                </label>

                {d.open ? (
                  <div className="flex items-center gap-2">
                    <TimeSelect
                      name={`opens_${d.weekday}`}
                      value={d.opens}
                      onChange={(v) => set(d.weekday, { opens: v })}
                      disabled={dis}
                      label={`${WEEKDAYS[lang][d.weekday - 1]} ${nb ? "åpner" : "opens"}`}
                      invalid={!!err}
                    />
                    <span className="text-muted">–</span>
                    <TimeSelect
                      name={`closes_${d.weekday}`}
                      value={d.closes}
                      onChange={(v) => set(d.weekday, { closes: v })}
                      disabled={dis}
                      label={`${WEEKDAYS[lang][d.weekday - 1]} ${nb ? "stenger" : "closes"}`}
                      invalid={!!err}
                    />
                    {overnight && <span className="text-[13px] text-muted">{nb ? "over midnatt" : "past midnight"}</span>}
                  </div>
                ) : (
                  <span className="text-sm text-muted">{nb ? "Stengt" : "Closed"}</span>
                )}
                {err && <p className="w-full text-[13px] text-crit-fg sm:ml-40 sm:w-auto">{err}</p>}
              </li>
            );
          })}
        </ul>

        <div className="mt-2 flex flex-wrap items-center justify-end gap-3 border-t border-line pt-5">
          <FormMessage ok={state.ok} message={state.message} />
          <Button type="submit" variant="primary" disabled={dis}>
            {pending && <Loader2 className="size-4 animate-spin" />}
            {nb ? "Lagre åpningstider" : "Save opening hours"}
          </Button>
        </div>
      </Card>
    </form>
  );
}
