"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Bike, ExternalLink, Globe, Loader2, Pause, Play, ShoppingBag } from "lucide-react";
import type { WebSettings } from "@/lib/channels";
import { getOpenStatus, openStatusLabel, type OpeningHour } from "@/lib/opening";
import { formatKr, oreToInput, parseKr } from "@/lib/format";
import { PageHeader } from "@/components/shell/PageHeader";
import { Badge, type Tone } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { Switch } from "@/components/ui/Switch";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { saveWebChannel, setWebStatus } from "../actions";

type Status = "not_connected" | "connected" | "unpublished" | "published" | "paused";
type Product = { id: string; kind: "product" | "heading"; name: string; description: string | null; price_ore: number; image_url: string | null; is_sold_out: boolean };
type Category = { id: string; name: string; products: Product[] };

const STATUS: Record<Status, { label: string; tone: Tone }> = {
  published: { label: "Publisert", tone: "ok" },
  paused: { label: "Pause", tone: "warn" },
  unpublished: { label: "Ikke publisert", tone: "off" },
  not_connected: { label: "Ikke publisert", tone: "off" },
  connected: { label: "Ikke publisert", tone: "off" },
};

export function WebChannelView({
  crumbs,
  lang,
  canEdit,
  status,
  publishedAt,
  guestMessage,
  settings,
  missing,
  store,
  stats,
  menu,
}: {
  crumbs: string[];
  lang: "nb" | "en";
  canEdit: boolean;
  status: Status;
  publishedAt: string | null;
  guestMessage: string;
  settings: WebSettings;
  missing: { text: string; href: string }[];
  store: { name: string; logo: string | null; hours: OpeningHour[] };
  stats: { sales: number; orders: number };
  menu: Category[];
}) {
  const router = useRouter();
  const [s, setS] = useState(settings);
  const [message, setMessage] = useState(guestMessage);
  const [fee, setFee] = useState(oreToInput(settings.delivery_fee_ore));
  const [minOrder, setMinOrder] = useState(settings.min_order_ore ? oreToInput(settings.min_order_ore) : "");
  const [confirm, setConfirm] = useState<null | "unpublished">(null);
  const [pending, start] = useTransition();
  const [now] = useState(() => new Date());
  const open = getOpenStatus(store.hours, now);
  const set = <K extends keyof WebSettings>(k: K, v: WebSettings[K]) => setS((p) => ({ ...p, [k]: v }));

  const dirty = JSON.stringify(s) !== JSON.stringify(settings) || message !== guestMessage || fee !== oreToInput(settings.delivery_fee_ore) || minOrder !== (settings.min_order_ore ? oreToInput(settings.min_order_ore) : "");

  function save() {
    const f = parseKr(fee || "0");
    const m = parseKr(minOrder || "0");
    if (f === null || m === null) return toast("Sjekk beløpene.", "error");
    start(async () => {
      const r = await saveWebChannel({ ...s, delivery_fee_ore: f, min_order_ore: m }, message);
      toast(r.message, r.ok ? "ok" : "error");
      if (r.ok) router.refresh();
    });
  }
  function changeStatus(to: "published" | "paused" | "unpublished") {
    start(async () => {
      const r = await setWebStatus(to);
      toast(r.message, r.ok ? "ok" : "error");
      setConfirm(null);
      if (r.ok) router.refresh();
    });
  }

  const live = status === "published";
  const actions = canEdit && (
    <div className="flex gap-2">
      {live && <Button onClick={() => changeStatus("paused")} disabled={pending}><Pause className="size-4" /> Pause</Button>}
      {status === "paused" && <Button variant="primary" onClick={() => changeStatus("published")} disabled={pending}><Play className="size-4" /> Fortsett</Button>}
      {(live || status === "paused") && <Button variant="ghost" onClick={() => setConfirm("unpublished")}>Avpubliser</Button>}
      {!live && status !== "paused" && (
        <Button variant="primary" onClick={() => changeStatus("published")} disabled={pending || missing.length > 0}>
          {pending && <Loader2 className="size-4 animate-spin" />} <Globe className="size-4" /> Publiser
        </Button>
      )}
    </div>
  );

  const label = "mb-1.5 block text-sm font-medium";
  const pubDate = publishedAt ? new Intl.DateTimeFormat("nb-NO", { day: "numeric", month: "long", timeZone: "Europe/Oslo" }).format(new Date(publishedAt)) : null;

  return (
    <>
      <PageHeader crumbs={crumbs} status={<Badge tone={STATUS[status].tone} dot>{STATUS[status].label}</Badge>} actions={actions} />
      <div className="grid gap-6 p-4 sm:p-6 lg:grid-cols-[1fr_360px] lg:p-8">
        <div className="space-y-6">
          {missing.length > 0 && (
            <div className="rounded-2xl border border-warn-fg/30 bg-warn-bg p-4 text-sm">
              <p className="flex items-center gap-2 font-medium text-warn-fg"><AlertTriangle className="size-4" /> Dette må ordnes før du kan publisere</p>
              <ul className="mt-2 space-y-1 pl-6">
                {missing.map((m) => (
                  <li key={m.text} className="list-disc text-ink">{m.text} – <Link href={m.href} className="underline underline-offset-2">fiks</Link></li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Card className="p-4">
              <p className="text-[13px] text-muted">Status</p>
              <p className="mt-1 font-semibold">{STATUS[status].label}</p>
              <p className="mt-0.5 text-[12px] text-muted">{live && pubDate ? `siden ${pubDate}` : status === "paused" ? "gjestene kan ikke bestille nå" : "gjestene ser ikke menyen"}</p>
            </Card>
            <Card className="p-4">
              <p className="text-[13px] text-muted">Nettsalg siste 30 dager</p>
              <p className="mt-1 text-xl font-semibold tabular-nums">{formatKr(stats.sales)}</p>
            </Card>
            <Card className="p-4">
              <p className="text-[13px] text-muted">Nettordrer siste 30 dager</p>
              <p className="mt-1 text-xl font-semibold tabular-nums">{stats.orders.toLocaleString("nb-NO")}</p>
            </Card>
          </div>

          <Card>
            <CardTitle>Henting og levering</CardTitle>
            <fieldset disabled={!canEdit} className="mt-4 space-y-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <Switch checked={s.pickup} onChange={(v) => set("pickup", v)} label="Henting" description="Gjesten henter i disken." />
                <Switch checked={s.delivery} onChange={(v) => set("delivery", v)} label="Levering" description="Dere leverer selv med egne sjåfører." />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Suffix id="prep" label="Ventetid" suffix="min" value={String(s.prep_minutes)} onChange={(v) => set("prep_minutes", Number(v.replace(/\D/g, "")) || 0)} hint="Tidligste hentetid etter bestilling." />
                <Suffix id="min" label="Minste bestilling" suffix="kr" value={minOrder} onChange={setMinOrder} placeholder="0" />
                {s.delivery && (
                  <>
                    <Suffix id="fee" label="Leveringsgebyr" suffix="kr" value={fee} onChange={setFee} />
                    <Suffix id="radius" label="Leveringsområde" suffix="km" value={String(s.delivery_radius_km).replace(".", ",")} onChange={(v) => set("delivery_radius_km", Number(v.replace(",", ".")) || 0)} hint="Avstand i luftlinje fra butikken." />
                  </>
                )}
              </div>
              <div>
                <label htmlFor="pre" className={label}>Forhåndsbestilling</label>
                <select id="pre" className={inputClass} value={s.preorder_days} onChange={(e) => set("preorder_days", Number(e.target.value))}>
                  <option value={0}>Bare for i dag</option>
                  {[1, 2, 3, 7, 14].map((d) => <option key={d} value={d}>Inntil {d} {d === 1 ? "dag" : "dager"} fram</option>)}
                </select>
              </div>
              <Switch checked={s.allow_notes} onChange={(v) => set("allow_notes", v)} label="Gjesten kan skrive en melding" description="F.eks. allergier eller «uten løk»." />
            </fieldset>
          </Card>

          <Card>
            <CardTitle>Melding til gjestene</CardTitle>
            <p className="mt-0.5 text-sm text-muted">Vises øverst på bestillingssiden.</p>
            <textarea aria-label="Melding til gjestene" rows={2} maxLength={200} disabled={!canEdit} className={cn(inputClass, "mt-3 h-auto py-2")} value={message} onChange={(e) => setMessage(e.target.value)}
              placeholder="F.eks. «Julemeny fra 1. desember!»" />
            <p className="mt-1 text-right text-[12px] text-muted">{message.length}/200</p>
          </Card>

          {canEdit && (
            <div className="flex justify-end">
              <Button variant="primary" onClick={save} disabled={!dirty || pending}>{pending && <Loader2 className="size-4 animate-spin" />} Lagre</Button>
            </div>
          )}
        </div>

        {/* Forhåndsvisning i telefonramme */}
        <div className="lg:sticky lg:top-6 lg:self-start">
          <p className="mb-2 flex items-center gap-1.5 text-[13px] font-medium text-muted"><ExternalLink className="size-3.5" /> Slik ser gjesten det</p>
          <div className="mx-auto w-full max-w-[340px] overflow-hidden rounded-[2.2rem] border-[6px] border-ink/90 bg-surface shadow-xl">
            <div className="h-[600px] overflow-y-auto">
              <div className="bg-card px-4 pt-5 pb-4">
                <div className="flex items-center gap-3">
                  {store.logo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={store.logo} alt="" className="size-11 rounded-xl object-cover" />
                  ) : (
                    <div className="flex size-11 items-center justify-center rounded-xl bg-accent font-semibold text-accent-text">{store.name.slice(0, 1)}</div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{store.name}</p>
                    <p className="text-[12px] text-muted" suppressHydrationWarning>{openStatusLabel(open, lang)}</p>
                  </div>
                </div>
                <div className="mt-3 flex gap-1.5 text-[12px]">
                  {s.pickup && <span className="flex items-center gap-1 rounded-full bg-card-muted px-2.5 py-1"><ShoppingBag className="size-3" /> Henting · {s.prep_minutes} min</span>}
                  {s.delivery && <span className="flex items-center gap-1 rounded-full bg-card-muted px-2.5 py-1"><Bike className="size-3" /> Levering · {formatKr(parseKr(fee || "0") ?? 0)}</span>}
                </div>
                {message.trim() && <p className="mt-3 rounded-xl bg-accent/10 px-3 py-2 text-[12px] text-ink">{message}</p>}
                {status === "paused" && <p className="mt-3 rounded-xl bg-warn-bg px-3 py-2 text-[12px] text-warn-fg">Vi tar ikke imot bestillinger akkurat nå.</p>}
              </div>
              <div className="sticky top-0 z-10 flex gap-1.5 overflow-x-auto border-y border-line bg-card px-4 py-2 text-[12px]">
                {menu.map((c) => <span key={c.id} className="shrink-0 rounded-full bg-card-muted px-2.5 py-1">{c.name}</span>)}
              </div>
              {menu.length === 0 ? (
                <p className="p-6 text-center text-[13px] text-muted">Ingen retter er til salgs på nett.</p>
              ) : (
                menu.map((c) => (
                  <div key={c.id} className="px-4 pt-4">
                    <p className="mb-2 text-[13px] font-semibold">{c.name}</p>
                    <div className="space-y-2">
                      {c.products.map((p) =>
                        p.kind === "heading" ? (
                          <p key={p.id} className="pt-1 text-[11px] font-medium tracking-wide text-muted uppercase">{p.name}</p>
                        ) : (
                          <div key={p.id} className={cn("flex gap-3 rounded-xl bg-card p-2.5", p.is_sold_out && "opacity-50")}>
                            <div className="min-w-0 flex-1">
                              <p className="text-[13px] font-medium">{p.name}</p>
                              {p.description && <p className="line-clamp-2 text-[11px] text-muted">{p.description}</p>}
                              <p className="mt-1 text-[12px] font-medium">{p.is_sold_out ? "Utsolgt" : formatKr(p.price_ore)}</p>
                            </div>
                            {p.image_url && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={p.image_url} alt="" className="size-14 shrink-0 rounded-lg object-cover" />
                            )}
                          </div>
                        ),
                      )}
                    </div>
                  </div>
                ))
              )}
              <div className="h-6" />
            </div>
          </div>
          <p className="mt-2 text-center text-[12px] text-muted">Selve bestillingssiden kobles på sammen med nettbetaling.</p>
        </div>
      </div>

      <Modal open={confirm === "unpublished"} onClose={() => setConfirm(null)} title="Avpublisere nettbestilling?">
        <p className="text-sm text-muted">Menyen forsvinner fra nettsiden og appen. Ordrer som allerede er lagt inn, påvirkes ikke. Bruk heller «Pause» hvis det bare gjelder en kort stund.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={() => setConfirm(null)}>Avbryt</Button>
          <Button variant="primary" onClick={() => changeStatus("unpublished")} disabled={pending}>Avpubliser</Button>
        </div>
      </Modal>
    </>
  );
}

function Suffix({ id, label, suffix, value, onChange, hint, placeholder }: { id: string; label: string; suffix: string; value: string; onChange: (v: string) => void; hint?: string; placeholder?: string }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">{label}</label>
      <div className="relative">
        <input id={id} inputMode="decimal" className={inputClass + " pr-12"} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
        <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted">{suffix}</span>
      </div>
      {hint && <p className="mt-1 text-[13px] text-muted">{hint}</p>}
    </div>
  );
}
