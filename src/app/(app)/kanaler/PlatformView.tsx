"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Bike, CheckCircle2, ChefHat, Clock, Landmark, Loader2, RefreshCw, Send } from "lucide-react";
import { formatKr } from "@/lib/format";
import { PageHeader } from "@/components/shell/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { toast } from "@/components/ui/Toast";
import { inputClass } from "@/components/forms/Field";
import { cancelPlatformRequest, requestPlatform } from "./actions";

const NAME = { wolt: "Wolt", foodora: "Foodora" };

export function PlatformView({
  kind,
  crumbs,
  canEdit,
  connected,
  requestedAt,
  contact,
  stats,
  productCount,
}: {
  kind: "wolt" | "foodora";
  crumbs: string[];
  canEdit: boolean;
  connected: boolean;
  requestedAt: string | null;
  contact: string;
  stats: { sales: number; orders: number };
  productCount: number;
}) {
  const router = useRouter();
  const name = NAME[kind];
  const [ask, setAsk] = useState(false);
  const [who, setWho] = useState(contact);
  const [pending, start] = useTransition();

  function send() {
    start(async () => {
      const r = await requestPlatform(kind, who);
      toast(r.message, r.ok ? "ok" : "error");
      if (r.ok) {
        setAsk(false);
        router.refresh();
      }
    });
  }
  function cancel() {
    start(async () => {
      const r = await cancelPlatformRequest(kind);
      toast(r.message, r.ok ? "ok" : "error");
      if (r.ok) router.refresh();
    });
  }

  const requested = requestedAt
    ? new Intl.DateTimeFormat("nb-NO", { day: "numeric", month: "long", timeZone: "Europe/Oslo" }).format(new Date(requestedAt))
    : null;
  const badge = connected ? <Badge tone="ok" dot>Tilkoblet</Badge> : requested ? <Badge tone="warn" dot>Forespurt</Badge> : <Badge tone="off" dot>Ikke tilkoblet</Badge>;

  const benefits = [
    { icon: ChefHat, title: "Ordrer rett på kjøkkenet", text: `Ordrer fra ${name} dukker opp i Pågående sammen med de andre. Ingen egen nettbrett.` },
    { icon: RefreshCw, title: "Menyen holdes oppdatert", text: `Priser, bilder og utsolgt-status sendes til ${name} automatisk.` },
    { icon: Clock, title: "Åpningstider og pause", text: `Når dere stenger eller pauser, gjør ${name} det samme.` },
    { icon: Landmark, title: "Oppgjør og statistikk", text: `Salget fra ${name} kommer med i statistikk og ukesoppgjør.` },
  ];

  return (
    <>
      <PageHeader crumbs={crumbs} status={badge} />
      <div className="mx-auto w-full max-w-4xl space-y-6 p-4 sm:p-6 lg:p-8">
        <Card>
          <div className="flex flex-wrap items-start gap-4">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-card-muted"><Bike className="size-6 text-muted" /></div>
            <div className="min-w-0 flex-1">
              <CardTitle>{connected ? `${name} er tilkoblet` : `${name} er ikke tilkoblet`}</CardTitle>
              <p className="mt-1 text-sm text-muted">
                {connected
                  ? `Ordrer fra ${name} kommer inn automatisk.`
                  : requested
                    ? `Du ba om tilkobling ${requested}. Vi tar kontakt for å koble til ${name}-kontoen deres.`
                    : `Koble til ${name} for å få ordrene inn i Palett. Dere trenger en avtale med ${name} fra før.`}
              </p>
            </div>
            {canEdit && !connected && (
              requested ? (
                <Button onClick={cancel} disabled={pending}>Trekk forespørsel</Button>
              ) : (
                <Button variant="primary" onClick={() => setAsk(true)}><Send className="size-4" /> Be om tilkobling</Button>
              )
            )}
          </div>
        </Card>

        <div className="grid gap-3 sm:grid-cols-3">
          <Card className="p-4">
            <p className="text-[13px] text-muted">Salg via {name}, 30 dager</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">{formatKr(stats.sales)}</p>
          </Card>
          <Card className="p-4">
            <p className="text-[13px] text-muted">Ordrer, 30 dager</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">{stats.orders.toLocaleString("nb-NO")}</p>
            {!connected && stats.orders > 0 && <p className="mt-0.5 text-[12px] text-muted">registrert manuelt</p>}
          </Card>
          <Card className="p-4">
            <p className="text-[13px] text-muted">Retter som kan sendes</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">{productCount}</p>
            <p className="mt-0.5 text-[12px] text-muted">til salgs på nett i menyen</p>
          </Card>
        </div>

        <Card>
          <CardTitle>Når {name} er koblet til</CardTitle>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2">
            {benefits.map((b) => (
              <li key={b.title} className="flex gap-3">
                <b.icon className="mt-0.5 size-5 shrink-0 text-muted" />
                <div>
                  <p className="text-sm font-medium">{b.title}</p>
                  <p className="text-[13px] text-muted">{b.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Modal open={ask} onClose={() => setAsk(false)} title={`Koble til ${name}`}>
        <p className="text-sm text-muted">Vi registrerer at dere vil koble til {name}, og tar kontakt for å sette det opp.</p>
        <label htmlFor="contact" className="mt-4 mb-1.5 block text-sm font-medium">Kontaktperson eller {name}-ID (valgfritt)</label>
        <input id="contact" className={inputClass} value={who} onChange={(e) => setWho(e.target.value)} maxLength={200} placeholder="Navn, telefon eller restaurant-ID" />
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={() => setAsk(false)}>Avbryt</Button>
          <Button variant="primary" onClick={send} disabled={pending}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />} Send forespørsel
          </Button>
        </div>
      </Modal>
    </>
  );
}
