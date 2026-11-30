"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, Smartphone } from "lucide-react";
import { PageHeader } from "@/components/shell/PageHeader";
import { PushToggle } from "@/components/shell/PushToggle";
import { InstallApp } from "@/components/shell/InstallApp";
import { Card, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Switch } from "@/components/ui/Switch";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { createClient } from "@/lib/supabase/client";
import { KIND_LABEL, NOTIFICATION_KINDS, timeAgo, type NotificationKind, type NotificationRow } from "@/lib/notifications";
import { markAllRead, saveNotificationPrefs } from "./actions";

export function NotificationsView(props: {
  crumbs: string[];
  tab: "list" | "settings";
  items: NotificationRow[];
  off: string[];
  pushOff: string[];
  isManager: boolean;
  checkHour: number;
}) {
  const router = useRouter();
  const [tab, setTab] = useState(props.tab);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [now] = useState(() => Date.now());
  const [pending, start] = useTransition();
  const [off, setOff] = useState(props.off);
  const [pushOff, setPushOff] = useState(props.pushOff);
  const dirty = off.join() !== props.off.join() || pushOff.join() !== props.pushOff.join();

  const items = useMemo(() => (unreadOnly ? props.items.filter((n) => !n.read_at) : props.items), [props.items, unreadOnly]);
  const unread = props.items.filter((n) => !n.read_at).length;

  function switchTab(t: "list" | "settings") {
    setTab(t);
    router.replace(t === "settings" ? "/varsler?fane=innstillinger" : "/varsler", { scroll: false });
  }

  async function openItem(n: NotificationRow) {
    if (!n.read_at) await createClient().from("notifications").update({ read_at: new Date().toISOString() }).eq("id", n.id);
    if (n.url) router.push(n.url);
    else router.refresh();
  }

  return (
    <>
      <PageHeader crumbs={props.crumbs} />
      <div className="mx-auto w-full max-w-3xl space-y-4 p-4 sm:p-6 lg:p-8">
        <div className="inline-flex rounded-xl border border-line bg-card p-0.5">
          {(
            [
              ["list", `Varsler${unread ? ` (${unread})` : ""}`],
              ["settings", "Innstillinger"],
            ] as const
          ).map(([t, label]) => (
            <button key={t} type="button" onClick={() => switchTab(t)} className={cn("h-8 rounded-lg px-3 text-sm font-medium", tab === t ? "bg-ink text-card" : "text-muted hover:text-ink")}>
              {label}
            </button>
          ))}
        </div>

        {tab === "list" ? (
          <Card className="p-0">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
              <label className="flex items-center gap-2 text-sm text-muted">
                <input type="checkbox" checked={unreadOnly} onChange={(e) => setUnreadOnly(e.target.checked)} className="accent-[var(--accent)]" />
                Bare uleste
              </label>
              {unread > 0 && (
                <Button variant="ghost" disabled={pending} onClick={() => start(async () => { await markAllRead(); router.refresh(); })}>
                  <CheckCheck className="size-4" /> Merk alle som lest
                </Button>
              )}
            </div>
            {items.length === 0 ? (
              <EmptyState icon={Bell} title={unreadOnly ? "Ingen uleste varsler" : "Ingen varsler ennå"} text="Varsler fra internkontroll og vaktplan dukker opp her." />
            ) : (
              <ul className="divide-y divide-line">
                {items.map((n) => (
                  <li key={n.id}>
                    <button type="button" onClick={() => openItem(n)} className={cn("flex w-full gap-3 px-4 py-3 text-left hover:bg-card-muted/60", !n.read_at && "bg-ok-bg/30")}>
                      <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read_at ? "bg-transparent" : "bg-accent")} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-ink">{n.title}</span>
                        {n.body && <span className="mt-0.5 block text-[13px] text-muted">{n.body}</span>}
                        <span className="mt-1 block text-[11px] text-muted">{KIND_LABEL[n.kind as NotificationKind] ?? n.kind}</span>
                      </span>
                      <span className="shrink-0 text-[12px] text-muted">{timeAgo(n.created_at, now)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        ) : (
          <>
            <Card>
              <CardTitle className="flex items-center gap-2"><Smartphone className="size-4 text-muted" /> Denne enheten</CardTitle>
              <p className="mt-0.5 mb-4 text-sm text-muted">Push-varsler kommer på låseskjermen selv når appen er lukket. Slå det på på hver telefon, iPad eller PC du bruker.</p>
              <PushToggle />
              <div className="mt-5 border-t border-line pt-4">
                <p className="mb-2 text-sm font-medium text-ink">Installer som app</p>
                <InstallApp />
              </div>
            </Card>

            <Card className="p-0">
              <div className="border-b border-line px-6 py-4">
                <CardTitle>Hva vil du varsles om?</CardTitle>
                <p className="mt-0.5 text-sm text-muted">«I appen» viser varselet i bjellen. «Push» sender det også til enhetene dine.</p>
              </div>
              <ul className="divide-y divide-line">
                {NOTIFICATION_KINDS.map((k) => {
                  const shown = !off.includes(k.kind);
                  const push = shown && !pushOff.includes(k.kind);
                  return (
                    <li key={k.kind} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-6 py-3">
                      <div className="min-w-48 flex-1">
                        <p className="text-sm font-medium text-ink">{k.label}</p>
                        <p className="text-[13px] text-muted">{k.text}</p>
                      </div>
                      <div className="flex items-center gap-4">
                        <Switch
                          checked={shown}
                          onChange={(v) => setOff(v ? off.filter((x) => x !== k.kind) : [...off, k.kind])}
                          label="I appen"
                          disabled={pending}
                        />
                        <Switch
                          checked={push}
                          onChange={(v) => setPushOff(v ? pushOff.filter((x) => x !== k.kind) : [...pushOff, k.kind])}
                          label="Push"
                          disabled={pending || !shown}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
              <div className="flex items-center justify-between gap-3 border-t border-line px-6 py-4">
                <p className="text-[13px] text-muted">
                  Du får bare varsler om det du er ansvarlig for{props.isManager ? ", og alt på stedet fordi du er leder" : ""}.
                </p>
                <Button
                  variant="primary"
                  disabled={!dirty || pending}
                  onClick={() =>
                    start(async () => {
                      const r = await saveNotificationPrefs(off, pushOff);
                      toast(r.message ?? "", r.ok ? "ok" : "error");
                      if (r.ok) router.refresh();
                    })
                  }
                >
                  Lagre
                </Button>
              </div>
            </Card>

            {props.isManager && (
              <p className="text-[13px] text-muted">
                Daglig sjekk av internkontroll kjører kl. {String(props.checkHour).padStart(2, "0")}:00.{" "}
                <Link href="/internkontroll/innstillinger" className="text-accent hover:underline">Endre tidspunkt</Link>
              </p>
            )}
          </>
        )}
      </div>
    </>
  );
}
