"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CreditCard, FileText, Loader2, Monitor, Store } from "lucide-react";
import { formatKr } from "@/lib/format";
import { PageHeader } from "@/components/shell/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { Switch } from "@/components/ui/Switch";
import { toast } from "@/components/ui/Toast";
import { inputClass } from "@/components/forms/Field";
import { RequestSetupButton } from "@/components/home/RequestSetupButton";
import { savePayment } from "./actions";

type Settings = {
  pay_in_store: boolean;
  pay_online: boolean;
  pay_invoice: boolean;
  invoice_reminder_enabled: boolean;
  invoice_reminder_days: number;
  online_payment_status: string;
};

const CONN = (status: string) =>
  status === "connected" ? <Badge tone="ok" dot>Tilkoblet</Badge> : status === "requested" ? <Badge tone="warn" dot>Oppstart forespurt</Badge> : <Badge tone="off" dot>Ikke tilkoblet</Badge>;

export function PaymentView({
  crumbs,
  canEdit,
  canRequest,
  settings,
  tills,
  unpaid,
}: {
  crumbs: string[];
  canEdit: boolean;
  canRequest: boolean;
  settings: Settings;
  tills: { id: string; name: string; status: string }[];
  unpaid: { count: number; total: number };
}) {
  const router = useRouter();
  const [s, setS] = useState(settings);
  const [days, setDays] = useState(String(settings.invoice_reminder_days));
  const [pending, start] = useTransition();
  const onlineReady = settings.online_payment_status === "connected";
  const dirty = JSON.stringify(s) !== JSON.stringify(settings) || days !== String(settings.invoice_reminder_days);

  function save() {
    start(async () => {
      const r = await savePayment({
        pay_in_store: s.pay_in_store,
        pay_online: s.pay_online,
        pay_invoice: s.pay_invoice,
        invoice_reminder_enabled: s.invoice_reminder_enabled,
        invoice_reminder_days: Number(days),
      });
      toast(r.message, r.ok ? "ok" : "error");
      if (r.ok) router.refresh();
    });
  }

  return (
    <>
      <PageHeader crumbs={crumbs} />
      <div className="mx-auto w-full max-w-3xl space-y-6 p-4 sm:p-6 lg:p-8">
        {!canEdit && <p className="rounded-2xl bg-card-muted p-4 text-sm text-muted">Bare brukere med full tilgang kan endre betalingsinnstillingene.</p>}

        <Card>
          <Row icon={Store} title="Betal i butikk" text="Gjesten betaler med kort, Vipps eller kontant når maten hentes.">
            <Switch checked={s.pay_in_store} onChange={(v) => setS({ ...s, pay_in_store: v })} disabled={!canEdit} label="Betal i butikk" hideLabel />
          </Row>
        </Card>

        <Card>
          <Row icon={CreditCard} title="Betal på nett" text="Kort, Apple Pay, Google Pay og Vipps når gjesten bestiller på nett og i appen." badge={CONN(settings.online_payment_status)}>
            <Switch checked={s.pay_online} onChange={(v) => setS({ ...s, pay_online: v })} disabled={!canEdit || !onlineReady} label="Betal på nett" hideLabel />
          </Row>
          {!onlineReady && (
            <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-4">
              <p className="flex-1 text-[13px] text-muted">
                {settings.online_payment_status === "requested"
                  ? "Vi har fått forespørselen og tar kontakt for å sette opp betalingsavtalen."
                  : "Nettbetaling krever en betalingsavtale. Be om oppstart, så hjelper vi dere."}
              </p>
              {canRequest && settings.online_payment_status !== "requested" && <RequestSetupButton target="payment" label="Be om oppstart" />}
            </div>
          )}
        </Card>

        <Card>
          <Row icon={FileText} title="Faktura" text="For bedriftskunder og catering. Fakturaordrer vises under Ordrer med kanalen Faktura.">
            <Switch checked={s.pay_invoice} onChange={(v) => setS({ ...s, pay_invoice: v })} disabled={!canEdit} label="Faktura" hideLabel />
          </Row>
          {s.pay_invoice && (
            <div className="mt-4 space-y-4 border-t border-line pt-4">
              <Switch checked={s.invoice_reminder_enabled} onChange={(v) => setS({ ...s, invoice_reminder_enabled: v })} disabled={!canEdit} label="Minn meg på ubetalte fakturaer" description="Ordren merkes «Følg opp» når fakturaen ikke er betalt." />
              {s.invoice_reminder_enabled && (
                <div className="max-w-48">
                  <label htmlFor="days" className="mb-1.5 block text-sm font-medium">Etter</label>
                  <div className="relative">
                    <input id="days" inputMode="numeric" className={inputClass + " pr-14"} value={days} disabled={!canEdit} onChange={(e) => setDays(e.target.value.replace(/\D/g, ""))} />
                    <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted">dager</span>
                  </div>
                </div>
              )}
              {unpaid.count > 0 && (
                <p className="text-[13px] text-muted">
                  Nå: {unpaid.count} ubetalte fakturaer på til sammen {formatKr(unpaid.total)}.{" "}
                  <Link href="/salg/ordrer?oppfolging=1" className="text-ink underline underline-offset-2">Se ordrene</Link>
                </p>
              )}
            </div>
          )}
        </Card>

        <Card>
          <CardTitle>Kasser</CardTitle>
          <p className="mt-0.5 text-sm text-muted">Kassesystemet kobles på senere. Da kommer kassesalget med i statistikk og oppgjør automatisk.</p>
          <ul className="mt-4 divide-y divide-line">
            {tills.length === 0 && <li className="py-3 text-sm text-muted">Ingen kasser registrert.</li>}
            {tills.map((t) => (
              <li key={t.id} className="flex items-center gap-3 py-3">
                <Monitor className="size-4 text-muted" />
                <span className="flex-1 text-sm">{t.name}</span>
                {CONN(t.status)}
              </li>
            ))}
          </ul>
          {canRequest && tills.some((t) => t.status === "not_connected") && (
            <div className="mt-2 flex justify-end"><RequestSetupButton target="till" label="Be om oppstart" /></div>
          )}
        </Card>

        {canEdit && (
          <div className="flex justify-end">
            <Button variant="primary" onClick={save} disabled={!dirty || pending}>{pending && <Loader2 className="size-4 animate-spin" />} Lagre</Button>
          </div>
        )}
      </div>
    </>
  );
}

function Row({ icon: Icon, title, text, badge, children }: { icon: typeof Store; title: string; text: string; badge?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-4">
      <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-card-muted"><Icon className="size-5 text-muted" /></div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2"><CardTitle>{title}</CardTitle>{badge}</div>
        <p className="mt-0.5 text-sm text-muted">{text}</p>
      </div>
      <div className="pt-1">{children}</div>
    </div>
  );
}
