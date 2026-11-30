"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Gift, Info, Loader2 } from "lucide-react";
import { CHANNEL_LABEL, type SalesChannel } from "@/lib/orders";
import { formatBp, formatKr, oreToInput, parseKr } from "@/lib/format";
import { PageHeader } from "@/components/shell/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { Switch } from "@/components/ui/Switch";
import { toast } from "@/components/ui/Toast";
import { inputClass } from "@/components/forms/Field";
import { saveRewards } from "../actions";

type Program = {
  is_active: boolean;
  earn_rate_bp: number;
  min_redeem_ore: number;
  max_redeem_pct_bp: number;
  expires_after_days: number | null;
  applies_to_channels: SalesChannel[];
};

const CHANNELS: SalesChannel[] = ["web", "pos", "kiosk"];
const pct = (bp: number) => String(bp / 100).replace(".", ",");
const parsePct = (s: string) => {
  const n = Number(s.replace(",", ".").replace("%", "").trim());
  return Number.isFinite(n) ? Math.round(n * 100) : NaN;
};

export function RewardsView({
  crumbs,
  canEdit,
  program,
  stats,
  paymentConnected,
}: {
  crumbs: string[];
  canEdit: boolean;
  program: Program;
  stats: { members: number; outstanding: number };
  paymentConnected: boolean;
}) {
  const router = useRouter();
  const [active, setActive] = useState(program.is_active);
  const [earn, setEarn] = useState(pct(program.earn_rate_bp));
  const [minRedeem, setMinRedeem] = useState(oreToInput(program.min_redeem_ore));
  const [maxPct, setMaxPct] = useState(pct(program.max_redeem_pct_bp));
  const [expires, setExpires] = useState(program.expires_after_days ? String(program.expires_after_days) : "");
  const [channels, setChannels] = useState<SalesChannel[]>(program.applies_to_channels);
  const [pending, start] = useTransition();

  const earnBp = parsePct(earn);
  const example = Number.isFinite(earnBp) ? Math.round((20000 * earnBp) / 10000) : 0;

  function save() {
    const min = parseKr(minRedeem);
    const maxBp = parsePct(maxPct);
    if (!Number.isFinite(earnBp) || !Number.isFinite(maxBp) || min === null) {
      toast("Sjekk tallene i skjemaet.", "error");
      return;
    }
    start(async () => {
      const r = await saveRewards({
        is_active: active,
        earn_rate_bp: earnBp,
        min_redeem_ore: min,
        max_redeem_pct_bp: maxBp,
        expires_after_days: expires.trim() ? Number(expires) : null,
        applies_to_channels: channels,
      });
      toast(r.message, r.ok ? "ok" : "error");
      if (r.ok) router.refresh();
    });
  }

  return (
    <>
      <PageHeader crumbs={crumbs} status={<Badge tone={program.is_active ? "ok" : "off"} dot>{program.is_active ? "På" : "Av"}</Badge>} />
      <div className="mx-auto w-full max-w-4xl space-y-6 p-4 sm:p-6 lg:p-8">
        {!paymentConnected && (
          <div className="flex gap-3 rounded-2xl border border-line bg-card-muted p-4 text-sm">
            <Info className="mt-0.5 size-4 shrink-0 text-muted" />
            <p className="text-muted">
              Du kan sette opp bonusprogrammet nå. Gjestene begynner å tjene bonus når nettbetaling er koblet til. Nettbetaling er <strong className="text-ink">ikke tilkoblet</strong> ennå.
            </p>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-3">
          <Card className="p-4">
            <p className="text-[13px] text-muted">Gjester med saldo</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">{stats.members.toLocaleString("nb-NO")}</p>
          </Card>
          <Card className="p-4">
            <p className="text-[13px] text-muted">Utestående bonus</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">{formatKr(stats.outstanding)}</p>
            <p className="mt-0.5 text-[12px] text-muted">det gjestene kan bruke</p>
          </Card>
          <Card className="p-4">
            <p className="text-[13px] text-muted">Opptjening</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">{formatBp(program.earn_rate_bp)}</p>
            <p className="mt-0.5 text-[12px] text-muted">av hver bestilling</p>
          </Card>
        </div>

        <Card>
          <div className="flex items-start gap-3">
            <div className="flex size-10 items-center justify-center rounded-2xl bg-card-muted"><Gift className="size-5 text-muted" /></div>
            <div className="flex-1">
              <CardTitle>Cashback</CardTitle>
              <p className="mt-0.5 text-sm text-muted">Gjestene får en andel av hver bestilling tilbake som bonus de kan bruke neste gang.</p>
            </div>
          </div>

          <div className="mt-6 space-y-5">
            <Switch checked={active} onChange={setActive} disabled={!canEdit} label="Bonusprogram på" description="Når det er av, tjener gjestene ingen ny bonus, men saldoen beholdes." />

            <div className="grid gap-4 sm:grid-cols-2">
              <NumField id="earn" label="Opptjening" suffix="%" value={earn} onChange={setEarn} disabled={!canEdit} hint={`Bestilling på 200 kr gir ${formatKr(example)} i bonus.`} />
              <NumField id="exp" label="Bonus utløper etter" suffix="dager" value={expires} onChange={setExpires} disabled={!canEdit} hint="La feltet stå tomt hvis bonusen aldri skal utløpe." />
              <NumField id="min" label="Kan brukes fra saldo på" suffix="kr" value={minRedeem} onChange={setMinRedeem} disabled={!canEdit} hint="Gjesten må ha minst så mye før bonusen kan brukes." />
              <NumField id="max" label="Maks andel av en bestilling" suffix="%" value={maxPct} onChange={setMaxPct} disabled={!canEdit} hint="Hvor mye av en bestilling som kan betales med bonus." />
            </div>

            <fieldset>
              <legend className="mb-2 text-sm font-medium">Gjelder i kanalene</legend>
              <div className="flex flex-wrap gap-2">
                {CHANNELS.map((ch) => {
                  const on = channels.includes(ch);
                  return (
                    <label key={ch} className="flex cursor-pointer items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm has-[:checked]:border-accent has-[:checked]:bg-accent/5">
                      <input type="checkbox" className="accent-[var(--accent)]" checked={on} disabled={!canEdit}
                        onChange={() => setChannels(on ? channels.filter((c) => c !== ch) : [...channels, ch])} />
                      {CHANNEL_LABEL[ch]}
                    </label>
                  );
                })}
              </div>
              <p className="mt-1.5 text-[13px] text-muted">Wolt og Foodora har egne fordelsprogrammer og er ikke med.</p>
            </fieldset>
          </div>

          {canEdit && (
            <div className="mt-6 flex justify-end border-t border-line pt-4">
              <Button variant="primary" onClick={save} disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />} Lagre</Button>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}

function NumField({ id, label, suffix, value, onChange, disabled, hint }: { id: string; label: string; suffix: string; value: string; onChange: (v: string) => void; disabled?: boolean; hint?: string }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">{label}</label>
      <div className="relative">
        <input id={id} inputMode="decimal" className={inputClass + " pr-14"} value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} />
        <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted">{suffix}</span>
      </div>
      {hint && <p className="mt-1 text-[13px] text-muted">{hint}</p>}
    </div>
  );
}
