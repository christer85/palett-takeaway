"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Loader2, ShieldCheck } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/Switch";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { formatQty, numToInput, parseNum } from "@/lib/stock";
import type { PurchaseOrderDetail } from "@/lib/data/stock";
import { receivePurchaseOrder } from "../../actions";

export function ReceiveSheet({ po, onClose }: { po: PurchaseOrderDetail; onClose: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const remaining = (l: PurchaseOrderDetail["lines"][number]) => Math.max(0, Math.round((l.qty - l.received) * 1000) / 1000);
  const [qty, setQty] = useState<Record<string, string>>(() => Object.fromEntries(po.lines.map((l) => [l.id, numToInput(remaining(l))])));
  const [comment, setComment] = useState("");
  const [ikOn, setIkOn] = useState(true);
  // Kontrollpunktene starter tomme og må besvares (eller «Alt OK» etter kontroll)
  const [ik, setIk] = useState<{ temperature: string; packaging_ok: boolean | null; dates_ok: boolean | null; labelling_ok: boolean | null; accepted: boolean | null; comment: string }>({ temperature: "", packaging_ok: null, dates_ok: null, labelling_ok: null, accepted: null, comment: "" });
  const allOk = ik.packaging_ok === true && ik.dates_ok === true && ik.labelling_ok === true;
  const unanswered = [ik.packaging_ok, ik.dates_ok, ik.labelling_ok, ik.accepted].some((x) => x === null);

  const parsed = po.lines.map((l) => ({ l, n: (qty[l.id] ?? "").trim() === "" ? 0 : parseNum(qty[l.id]) }));
  const invalid = parsed.some((p) => p.n === null || (p.n ?? 0) < 0);
  const deviations = parsed.filter((p) => p.n !== null && Math.abs(p.l.received + (p.n ?? 0) - p.l.qty) > 0.0005);

  function setAll(fn: (l: PurchaseOrderDetail["lines"][number]) => number) {
    setQty(Object.fromEntries(po.lines.map((l) => [l.id, numToInput(fn(l))])));
  }

  function save() {
    setError(null);
    if (invalid) return setError("Sjekk antallene. Bruk tall, f.eks. 2 eller 0,5.");
    const t = ik.temperature.trim() ? parseNum(ik.temperature) : null;
    if (ikOn && ik.temperature.trim() && t === null) return setError("Ugyldig temperatur.");
    if (ikOn && unanswered) return setError("Svar på alle punktene i IK-kontrollen, eller trykk «Alt OK» etter at du har kontrollert varene.");
    if (ikOn && (!allOk || !ik.accepted) && !ik.comment.trim()) return setError("Skriv kort hva som ikke var i orden i IK-kontrollen.");
    const lines = parsed.filter((p) => (p.n ?? 0) > 0).map((p) => ({ line_id: p.l.id, qty: p.n as number }));
    if (!lines.length && !ikOn) return setError("Skriv inn mottatt antall.");
    start(async () => {
      const r = await receivePurchaseOrder({
        po_id: po.id,
        lines,
        comment,
        ik: ikOn ? { temperature_c: t, packaging_ok: ik.packaging_ok!, dates_ok: ik.dates_ok!, labelling_ok: ik.labelling_ok!, accepted: ik.accepted!, comment: ik.comment } : null,
      });
      if (!r.ok) return setError(r.message ?? "Kunne ikke registrere.");
      toast(r.message ?? "Registrert.");
      router.refresh();
      onClose();
    });
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={`Ta imot bestilling #${po.number}`}
      subtitle={po.supplier.name}
      width="max-w-2xl"
      footer={
        <div className="flex items-center justify-between gap-2">
          <p className="text-[13px] text-muted">{deviations.length ? `${deviations.length} ${deviations.length === 1 ? "linje" : "linjer"} med avvik` : "Alt stemmer med bestillingen"}</p>
          <div className="flex gap-2">
            <Button onClick={onClose}>Avbryt</Button>
            <Button variant="primary" onClick={save} disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />} Registrer mottak</Button>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" onClick={() => setAll(remaining)}>Alt som bestilt</Button>
          <Button variant="ghost" onClick={() => setAll(() => 0)}>Nullstill</Button>
        </div>

        <ul className="divide-y divide-line rounded-2xl border border-line">
          {parsed.map(({ l, n }) => {
            const after = l.received + (n ?? 0);
            const diff = Math.round((after - l.qty) * 1000) / 1000;
            return (
              <li key={l.id} className={cn("flex items-center gap-3 px-3 py-2.5", n !== null && diff !== 0 && "bg-warn-bg/40")}>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-ink">{l.name}</p>
                  <p className="text-[12px] text-muted">
                    Bestilt {formatQty(l.qty)} {l.order_unit_name}
                    {l.received > 0 && ` · mottatt før ${formatQty(l.received)}`}
                    {n !== null && diff !== 0 && <span className="font-medium text-warn-fg"> · {diff > 0 ? `${formatQty(diff)} for mye` : `mangler ${formatQty(-diff)}`}</span>}
                  </p>
                </div>
                <div className="relative w-36 shrink-0">
                  <input
                    inputMode="decimal"
                    aria-label={`Mottatt ${l.name}`}
                    className={cn(inputClass, "h-10 pr-16 text-right tabular", n === null && "border-crit-fg")}
                    value={qty[l.id] ?? ""}
                    onChange={(e) => setQty({ ...qty, [l.id]: e.target.value })}
                  />
                  <span className="pointer-events-none absolute top-1/2 right-3 max-w-14 -translate-y-1/2 truncate text-[12px] text-muted">{l.order_unit_name}</span>
                </div>
              </li>
            );
          })}
        </ul>

        <div>
          <label htmlFor="rc-comment" className="mb-1.5 block text-sm font-medium text-ink">Kommentar til mottaket (valgfritt)</label>
          <input id="rc-comment" className={inputClass} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="F.eks. «restordre på laks»" maxLength={1000} />
        </div>

        <div className="rounded-2xl border border-line p-4">
          <Switch checked={ikOn} onChange={setIkOn} label="IK-Mat: varemottakskontroll" description="Registreres også under Internkontroll → IK-Mat. Avvik lager avvik automatisk." />
          {ikOn && (
            <div className="mt-4 space-y-3">
              <div className="flex items-center gap-3">
                <label htmlFor="rc-temp" className="w-40 text-sm text-ink">Temperatur ved mottak</label>
                <div className="relative w-28">
                  <input id="rc-temp" inputMode="decimal" className={cn(inputClass, "pr-9 tabular")} value={ik.temperature} onChange={(e) => setIk({ ...ik, temperature: e.target.value })} placeholder="–" />
                  <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted">°C</span>
                </div>
              </div>
              <div className="space-y-2 text-sm">
                {([["packaging_ok", "Emballasje hel"], ["dates_ok", "Holdbarhet OK"], ["labelling_ok", "Merking OK"]] as const).map(([k, label]) => (
                  <div key={k} className="flex items-center justify-between gap-3">
                    <span className={cn(ik[k] === null && "font-medium")}>{label}</span>
                    <div className="grid grid-cols-2 gap-1 rounded-xl bg-card-muted p-1">
                      <button type="button" aria-pressed={ik[k] === true} onClick={() => setIk({ ...ik, [k]: true })} className={cn("rounded-lg px-3 py-1 text-[13px] font-medium", ik[k] === true ? "bg-ok-bg text-ok-fg" : "text-muted")}>OK</button>
                      <button type="button" aria-pressed={ik[k] === false} onClick={() => setIk({ ...ik, [k]: false })} className={cn("rounded-lg px-3 py-1 text-[13px] font-medium", ik[k] === false ? "bg-crit-bg text-crit-fg" : "text-muted")}>Ikke OK</button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" className="h-9" onClick={() => setIk({ ...ik, packaging_ok: true, dates_ok: true, labelling_ok: true, accepted: true })}>
                  <ShieldCheck className="size-4" /> Alt OK
                </Button>
                {([[true, "Godkjent"], [false, "Avvist"]] as const).map(([v, label]) => (
                  <label key={label} className={cn("inline-flex h-9 cursor-pointer items-center gap-2 rounded-xl border px-3 text-sm", ik.accepted === v ? (v ? "border-accent bg-ok-bg text-ok-fg" : "border-crit-fg/40 bg-crit-bg text-crit-fg") : "border-line text-muted")}>
                    <input
                      type="radio"
                      className="sr-only"
                      checked={ik.accepted === v}
                      onChange={() => {
                        setIk({ ...ik, accepted: v });
                        if (!v) setAll(() => 0);
                      }}
                    />
                    {v ? <ShieldCheck className="size-4" /> : <AlertTriangle className="size-4" />} {label}
                  </label>
                ))}
              </div>
              {ik.accepted === false && <p className="text-[13px] text-crit-fg">Avvist levering: antallene er satt til 0. Endre dem hvis dere beholdt noe av leveransen.</p>}
              {!unanswered && (!allOk || !ik.accepted) && (
                <input className={inputClass} placeholder="Hva var ikke i orden? (påkrevd)" value={ik.comment} onChange={(e) => setIk({ ...ik, comment: e.target.value })} maxLength={2000} />
              )}
            </div>
          )}
        </div>

        {error && <p role="alert" className="rounded-xl bg-crit-bg p-3 text-sm text-crit-fg">{error}</p>}
      </div>
    </Sheet>
  );
}
