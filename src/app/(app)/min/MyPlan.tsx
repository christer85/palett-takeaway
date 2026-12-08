"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, CheckCircle2, ClipboardList, Clock, Loader2, MapPin, Megaphone, Pin, Repeat, UserX } from "lucide-react";
import { DoChecklist } from "@/app/(app)/internkontroll/ik-mat/CleaningPanel";
import type { Checklist } from "@/app/(app)/internkontroll/ik-mat/types";
import type { MyPage } from "./data";
import { formatDayLong, osloDateString } from "@/lib/format";
import { formatHM, formatHours, minutes, osloDate, osloTime } from "@/lib/time";
import { PageHeader } from "@/components/shell/PageHeader";
import { Card, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { answerSwap, markNewsRead, requestSwap, togglePunch } from "./actions";
import { getPosition } from "@/lib/geo";
import { PushToggle } from "@/components/shell/PushToggle";

export function MyPlan({ data }: { data: MyPage }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [locating, setLocating] = useState(false);
  const [swap, setSwap] = useState<MyPage["shifts"][number] | null>(null);
  const [doing, setDoing] = useState<(Checklist & { progress: string[] }) | null>(null);
  const { ctx, me } = data;
  const role = (id: string | null) => ctx.roles.find((r) => r.id === id)?.name ?? "";
  const dep = (id: string | null) => ctx.departments.find((d) => d.id === id);
  const name = (id: string) => ctx.employees.find((e) => e.id === id)?.first_name ?? "En kollega";
  const today = osloDateString();

  if (!me) {
    return (
      <>
        <PageHeader crumbs={["Min side"]} />
        <div className="p-4 sm:p-8">
          <Card className="p-0">
            <EmptyState icon={UserX} title="Du er ikke registrert som medarbeider" text="Be lederen din legge deg inn under Vaktplan → Medarbeidere med mobilnummeret du logger inn med." />
          </Card>
        </div>
      </>
    );
  }

  const run = (fn: () => Promise<{ ok: boolean; message?: string }>) =>
    start(async () => {
      const r = await fn();
      toast(r.message ?? "", r.ok ? "ok" : "error");
      router.refresh();
    });

  const weekMinutes = data.shifts.filter((s) => osloDate(s.starts_at) < addDaysStr(today, 7)).reduce((n, s) => n + minutes(s.starts_at, s.ends_at) - s.break_minutes, 0);

  return (
    <>
      <PageHeader crumbs={["Min side", "Min plan"]} />
      <div className="mx-auto w-full max-w-2xl space-y-4 p-4 sm:p-6">
        <p className="text-sm text-muted first-letter:uppercase">{formatDayLong(new Date())}</p>
        <h1 className="-mt-2 text-2xl font-semibold tracking-tight text-ink">Hei, {me.first_name}!</h1>

        <PunchCard
          punch={data.punch}
          next={data.shifts[0]}
          pending={pending || locating}
          locating={locating}
          geofence={data.ctx.settings.punch_geofence_enabled && data.ctx.settings.punch_lat !== null}
          onPunch={async () => {
            if (data.ctx.settings.punch_geofence_enabled && data.ctx.settings.punch_lat !== null) {
              setLocating(true);
              const pos = await getPosition();
              setLocating(false);
              run(() => togglePunch(pos));
            } else run(() => togglePunch());
          }}
        />

        {data.checklists.length > 0 && (
          <Card>
            <CardTitle>Åpning og stenging i dag</CardTitle>
            <ul className="mt-3 space-y-2">
              {data.checklists.map((l) => (
                <li key={l.id}>
                  <button
                    type="button"
                    onClick={() => setDoing(l)}
                    disabled={!!l.doneAt}
                    className={cn("flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left", l.doneAt ? "border-line" : "border-warn-fg/60 hover:bg-card-muted")}
                  >
                    <ClipboardList className="size-5 shrink-0 text-muted" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-ink">{l.name}</span>
                      <span className="block text-[12px] text-muted">{l.timing === "apning" ? "Ved åpning" : "Ved stenging"} · {l.items.length} punkter</span>
                    </span>
                    {l.doneAt ? (
                      <Badge tone="ok"><CheckCircle2 className="size-3" /> Tatt {osloTime(l.doneAt)}</Badge>
                    ) : l.progress.length ? (
                      <Badge tone="warn">{l.progress.length} av {l.items.length}</Badge>
                    ) : (
                      <Badge tone="warn">Ikke tatt</Badge>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {data.incoming.length > 0 && (
          <Card className="border-warn-fg/40 bg-warn-bg/40">
            <CardTitle>Forespørsler til deg</CardTitle>
            <ul className="mt-3 space-y-3">
              {data.incoming.map((r) => {
                const sh = r.shifts as { starts_at: string; ends_at: string } | null;
                return (
                  <li key={r.id} className="text-sm">
                    <p className="text-ink">
                      <span className="font-medium">{name(r.employee_id)}</span> spør om du kan ta vakten{" "}
                      {sh && <span className="font-medium capitalize">{formatDayLong(new Date(sh.starts_at))} {osloTime(sh.starts_at)}–{osloTime(sh.ends_at)}</span>}
                    </p>
                    {r.message && <p className="text-muted">«{r.message}»</p>}
                    <div className="mt-2 flex gap-2">
                      <Button variant="primary" className="h-9" disabled={pending} onClick={() => run(() => answerSwap(r.id, true))}>Ja, jeg tar den</Button>
                      <Button className="h-9" disabled={pending} onClick={() => run(() => answerSwap(r.id, false))}>Nei takk</Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>
        )}

        <Card className="p-0">
          <div className="flex items-baseline justify-between px-5 pt-5">
            <CardTitle>Mine vakter</CardTitle>
            <span className="text-[13px] text-muted">{formatHours(weekMinutes)} neste 7 dager</span>
          </div>
          {data.shifts.length === 0 ? (
            <EmptyState icon={Clock} title="Ingen vakter" text="Publiserte vakter de neste fire ukene vises her." />
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {data.shifts.map((s) => {
                const d = dep(s.department_id);
                const swapPending = data.requests.some((r) => r.shift_id === s.id && r.status === "pending");
                return (
                  <li key={s.id} className="flex items-center gap-3 px-5 py-3.5">
                    <span className="w-1 self-stretch rounded-full" style={{ background: d?.color }} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-ink capitalize">
                        {osloDate(s.starts_at) === today ? "I dag" : formatDayLong(new Date(s.starts_at))}
                      </span>
                      <span className="block text-[13px] text-muted tabular">
                        {osloTime(s.starts_at)}–{osloTime(s.ends_at)} · {role(s.staff_role_id)} · {d?.name}
                        {s.note && ` · ${s.note}`}
                      </span>
                    </span>
                    {swapPending ? (
                      <Badge tone="warn">Bytte venter</Badge>
                    ) : (
                      s.starts_at > new Date().toISOString() && (
                        <Button variant="ghost" className="h-9 px-2.5 text-[13px]" onClick={() => setSwap(s)}>
                          <Repeat className="size-4" /> Bytt
                        </Button>
                      )
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        {data.open.length > 0 && (
          <Card className="p-0">
            <div className="px-5 pt-5">
              <CardTitle>Ledige vakter i din avdeling</CardTitle>
              <p className="mt-1 text-[13px] text-muted">Si fra til lederen din hvis du kan ta en av dem.</p>
            </div>
            <ul className="mt-3 divide-y divide-line">
              {data.open.map((s) => (
                <li key={s.id} className="px-5 py-3 text-sm">
                  <span className="font-medium text-ink capitalize">{formatDayLong(new Date(s.starts_at))}</span>{" "}
                  <span className="text-muted tabular">{osloTime(s.starts_at)}–{osloTime(s.ends_at)} · {role(s.staff_role_id)}</span>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {data.news.length > 0 && (
          <Card>
            <CardTitle>Nyheter</CardTitle>
            <ul className="mt-3 space-y-4">
              {data.news.map((n) => {
                const read = data.readNews.includes(n.id);
                return (
                  <li key={n.id}>
                    <p className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                      {n.is_pinned ? <Pin className="size-3.5 text-accent" /> : <Megaphone className="size-3.5 text-muted" />}
                      {n.title}
                    </p>
                    <p className="mt-0.5 text-sm whitespace-pre-line text-muted">{n.body}</p>
                    {read ? (
                      <p className="mt-1.5 flex items-center gap-1 text-[12px] text-ok-fg"><Check className="size-3.5" /> Lest</p>
                    ) : (
                      <Button className="mt-2 h-9" disabled={pending} onClick={() => run(() => markNewsRead(n.id))}>
                        <Check className="size-4" /> Jeg har lest
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>
        )}

        <PushToggle className="w-full" onLabel="Få varsel om ny vaktplan og bytter" />
      </div>

      {doing && <DoChecklist list={doing} period={today} initialDone={doing.progress} staff={[]} isKitchen={false} myEmployeeId={me.id} onClose={() => setDoing(null)} />}
      {swap && <SwapDialog shift={swap} data={data} onClose={() => setSwap(null)} onDone={() => { setSwap(null); router.refresh(); }} />}
    </>
  );
}

function addDaysStr(d: string, n: number) {
  const [y, m, dd] = d.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, dd + n)).toISOString().slice(0, 10);
}

function PunchCard({ punch, next, pending, locating, geofence, onPunch }: { punch: MyPage["punch"]; next?: MyPage["shifts"][number]; pending: boolean; locating: boolean; geofence: boolean; onPunch: () => void }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  const inside = !!punch;
  return (
    <Card className={cn("text-center", inside && "border-accent bg-ok-bg/40")}>
      <p className="text-sm text-muted">
        {inside
          ? `Stemplet inn kl. ${osloTime(punch!.punched_in_at)} · ${formatHM(Math.floor((now - Date.parse(punch!.punched_in_at)) / 60000))} t`
          : next
            ? `Neste vakt: ${osloDate(next.starts_at) === osloDateString() ? "i dag" : formatDayLong(new Date(next.starts_at))} kl. ${osloTime(next.starts_at)}`
            : "Ingen planlagte vakter"}
      </p>
      <button
        onClick={onPunch}
        disabled={pending}
        className={cn(
          "mx-auto mt-4 flex size-40 flex-col items-center justify-center rounded-full text-lg font-semibold shadow-lg transition-transform active:scale-95 disabled:opacity-60",
          inside ? "bg-crit-fg text-white" : "bg-accent text-accent-text",
        )}
      >
        {pending ? <Loader2 className="size-7 animate-spin" /> : <Clock className="mb-1 size-7" />}
        {inside ? "Stemple ut" : "Stemple inn"}
      </button>
      {geofence && (
        <p className="mt-3 flex items-center justify-center gap-1.5 text-[12px] text-muted">
          <MapPin className="size-3.5" /> {locating ? "Henter posisjon …" : "Posisjonen sjekkes når du stempler (lagres ikke)."}
        </p>
      )}
    </Card>
  );
}

function SwapDialog({ shift, data, onClose, onDone }: { shift: MyPage["shifts"][number]; data: MyPage; onClose: () => void; onDone: () => void }) {
  const [target, setTarget] = useState<string>("");
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  const colleagues = data.ctx.employees.filter(
    (e) => e.id !== data.me!.id && e.is_active && shift.department_id && e.departments.includes(shift.department_id) && (!shift.staff_role_id || e.roles.includes(shift.staff_role_id)),
  );
  return (
    <Modal open onClose={onClose} title="Bytte vakt">
      <p className="text-sm text-muted capitalize">{formatDayLong(new Date(shift.starts_at))} {osloTime(shift.starts_at)}–{osloTime(shift.ends_at)}</p>
      <label className="mt-4 block text-sm">
        <span className="mb-1 block font-medium text-ink">Hvem kan ta den?</span>
        <select className={inputClass} value={target} onChange={(e) => setTarget(e.target.value)}>
          <option value="">Gi den bort – meld den som ledig</option>
          {colleagues.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      <input className={cn(inputClass, "mt-3")} placeholder="Melding (valgfritt)" value={msg} onChange={(e) => setMsg(e.target.value)} aria-label="Melding" />
      <p className="mt-2 text-[12px] text-muted">Vakten er din til lederen har godkjent byttet.</p>
      <div className="mt-5 flex justify-end gap-2">
        <Button onClick={onClose}>Avbryt</Button>
        <Button variant="primary" disabled={pending} onClick={() => start(async () => { const r = await requestSwap(shift.id, target || null, msg); toast(r.message ?? "", r.ok ? "ok" : "error"); if (r.ok) onDone(); })}>
          Send forespørsel
        </Button>
      </div>
    </Modal>
  );
}
