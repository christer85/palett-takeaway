import Link from "next/link";
import { AlertTriangle, CalendarClock, ChevronRight, ClipboardCheck, GraduationCap, ShieldAlert, Thermometer } from "lucide-react";
import type { IkDashboard } from "@/lib/data/ik";
import { ikDate } from "@/lib/ik";
import { osloDateString } from "@/lib/format";
import { Badge } from "@/components/ui/Badge";
import { Card, CardTitle } from "@/components/ui/Card";
import { cn } from "@/components/ui/cn";

const MONTH = new Intl.DateTimeFormat("nb-NO", { month: "long", timeZone: "Europe/Oslo" });

/** Internkontroll i tall. compact = kortversjon til Hjem. */
export function IkSummary({ data, isManager, compact = false }: { data: IkDashboard; isManager: boolean; compact?: boolean }) {
  const dev = data.open_deviations;
  const sev = dev.by_severity;
  const serious = (sev.kritisk ?? 0) + (sev.hoy ?? 0);
  const risk = data.risk_levels;
  const riskTotal = (risk.lav ?? 0) + (risk.middels ?? 0) + (risk.hoy ?? 0);
  const temp = data.temperature_today;
  const today = osloDateString();
  const month = MONTH.format(new Date());

  const tiles = [
    {
      href: "/internkontroll/avvik",
      icon: ShieldAlert,
      label: "Åpne avvik",
      value: dev.total,
      tone: dev.overdue > 0 || serious > 0 ? "crit" : dev.total > 0 ? "warn" : "ok",
      sub: dev.total === 0 ? "Ingen åpne avvik" : [dev.overdue ? `${dev.overdue} forfalt` : null, serious ? `${serious} høy/kritisk` : null].filter(Boolean).join(" · ") || "Ingen forfalte",
    },
    {
      href: "/internkontroll/arshjul",
      icon: CalendarClock,
      label: "Forfalte aktiviteter",
      value: data.overdue_activities,
      tone: data.overdue_activities > 0 ? "crit" : "ok",
      sub: data.overdue_activities ? "i årshjulet" : "Alt i rute",
    },
    {
      href: "/internkontroll/ik-mat",
      icon: Thermometer,
      label: "Temperatur i dag",
      value: `${temp.logged}/${temp.units}`,
      tone: temp.units === 0 ? "off" : temp.logged >= temp.units ? "ok" : "warn",
      sub: temp.units === 0 ? "Ingen enheter" : temp.logged >= temp.units ? "Alle enheter er målt" : `${temp.units - temp.logged} gjenstår`,
    },
    ...(isManager
      ? [{
          href: "/internkontroll/kompetanse",
          icon: GraduationCap,
          label: "Kurs som går ut",
          value: data.expiring_certifications,
          tone: data.expiring_certifications > 0 ? "warn" : "ok",
          sub: "innen 30 dager",
        }]
      : []),
  ] as const;

  const toneBar = { ok: "bg-ok-fg", warn: "bg-warn-fg", crit: "bg-crit-fg", off: "bg-off-fg" } as const;

  return (
    <div className="space-y-4">
      <div className={cn("grid gap-3", isManager ? "grid-cols-2 lg:grid-cols-4" : "grid-cols-2 lg:grid-cols-3")}>
        {tiles.map((t) => (
          <Link key={t.label} href={t.href} className="group relative overflow-hidden rounded-[var(--radius-card)] border border-line bg-card p-4 hover:bg-card-muted/50">
            <span className={cn("absolute inset-y-0 left-0 w-1", toneBar[t.tone as keyof typeof toneBar])} aria-hidden />
            <p className="flex items-center gap-1.5 text-[13px] text-muted"><t.icon className="size-4" /> {t.label}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{t.value}</p>
            <p className="mt-0.5 text-[12px] text-muted">{t.sub}</p>
          </Link>
        ))}
      </div>

      {!compact && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardTitle><Link href="/internkontroll/risiko" className="hover:underline">Risiko per nivå</Link></CardTitle>
            {riskTotal === 0 ? (
              <p className="mt-2 text-sm text-muted">Ingen risikoanalyser ennå. <Link href="/internkontroll/risiko" className="text-accent hover:underline">Lag den første</Link>.</p>
            ) : (
              <div className="mt-4 space-y-2">
                {(["hoy", "middels", "lav"] as const).map((l) => {
                  const n = risk[l] ?? 0;
                  return (
                    <div key={l} className="flex items-center gap-3 text-sm">
                      <span className="w-16 text-muted">{l === "hoy" ? "Høy" : l === "middels" ? "Middels" : "Lav"}</span>
                      <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-card-muted">
                        <span className={cn("block h-full rounded-full", l === "hoy" ? "bg-crit-fg" : l === "middels" ? "bg-warn-fg" : "bg-ok-fg")}
                          style={{ width: `${(n / riskTotal) * 100}%` }} />
                      </span>
                      <span className="w-8 text-right tabular-nums">{n}</span>
                    </div>
                  );
                })}
                {data.reviews_due > 0 && <p className="pt-1 text-[13px] text-warn-fg">{data.reviews_due} analyser skal revideres innen 30 dager.</p>}
              </div>
            )}
          </Card>

          <Card>
            <CardTitle className="first-letter:uppercase"><Link href="/internkontroll/arshjul" className="hover:underline">Årshjul for {month}</Link></CardTitle>
            {data.month_activities.length === 0 ? (
              <p className="mt-2 text-sm text-muted">Ingen aktiviteter denne måneden.</p>
            ) : (
              <ul className="mt-3 divide-y divide-line">
                {data.month_activities.map((a) => {
                  const late = a.status === "planlagt" && a.due_date < today;
                  return (
                    <li key={a.id} className="flex items-center gap-3 py-2 text-sm">
                      <span className={cn("w-24 shrink-0 tabular-nums", late ? "font-medium text-crit-fg" : "text-muted")}>{ikDate(a.due_date)}</span>
                      <span className={cn("flex-1", a.status !== "planlagt" && "text-muted line-through")}>{a.title}</span>
                      {late ? <Badge tone="crit"><AlertTriangle className="size-3" /> Forfalt</Badge>
                        : a.status === "utfort" ? <Badge tone="ok">Utført</Badge>
                        : a.status === "hoppet_over" ? <Badge tone="off">Hoppet over</Badge> : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      )}

      {compact && (
        <Link href="/internkontroll/oversikt" className="inline-flex items-center gap-1 text-sm text-accent hover:underline">
          <ClipboardCheck className="size-4" /> Til internkontroll <ChevronRight className="size-4" />
        </Link>
      )}
    </div>
  );
}
