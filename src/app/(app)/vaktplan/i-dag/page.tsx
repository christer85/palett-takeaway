import Link from "next/link";
import { ArrowRight, CheckCircle2, ClipboardList, Lock, Megaphone, Plane, Timer } from "lucide-react";
import { getPrefs } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { getStaffContext } from "@/lib/data/staff";
import { getStore } from "@/lib/data/store";
import { addDays, formatDayLong, osloDateString } from "@/lib/format";
import { mondayOf, shortDay, toUtc } from "@/lib/period";
import { osloTime } from "@/lib/time";
import { PageHeader } from "@/components/shell/PageHeader";
import { OpenStatusBadge } from "@/components/home/OpenStatusBadge";
import { Card, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { buttonClass } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { LockButton } from "./LockButton";
import { formatDistance } from "@/lib/geo";

export const metadata = { title: "I dag" };

const ABS: Record<string, string> = {
  vacation: "Ferie",
  sick: "Syk",
  child_sick: "Syk barn",
  leave: "Permisjon",
  other: "Fravær",
};
const PERIOD = {
  in_progress: { label: "Pågår", tone: "off" },
  needs_lock: { label: "Må låses", tone: "warn" },
  locked: { label: "Låst", tone: "ok" },
} as const;

export default async function TodayPage() {
  const { dict } = await getPrefs();
  const ctx = await getStaffContext();
  const store = await getStore(ctx.locationId);
  const supabase = await createClient();
  const today = osloDateString();
  const [shifts, punches, absent, periods, requests, news, lists, logs] = await Promise.all([
    supabase
      .from("shifts")
      .select(
        "id, employee_id, starts_at, ends_at, staff_role_id, department_id",
      )
      .eq("location_id", ctx.locationId)
      .gte("starts_at", toUtc(today))
      .lt("starts_at", toUtc(addDays(today, 1)))
      .order("starts_at"),
    supabase
      .from("punches")
      .select(
        "employee_id, shift_id, punched_in_at, punched_out_at, in_geo, in_distance_m, out_geo, out_distance_m",
      )
      .eq("location_id", ctx.locationId)
      .gte("punched_in_at", toUtc(today)),
    supabase
      .from("absences")
      .select("employee_id, kind, starts_on, ends_on, status")
      .eq("location_id", ctx.locationId)
      .lte("starts_on", today)
      .gte("ends_on", today)
      .neq("status", "rejected"),
    supabase
      .from("pay_periods")
      .select("id, starts_on, ends_on, status")
      .eq("location_id", ctx.locationId)
      .order("starts_on", { ascending: false })
      .limit(3),
    supabase
      .from("requests")
      .select("id", { count: "exact", head: true })
      .eq("location_id", ctx.locationId)
      .eq("status", "pending"),
    supabase
      .from("news_posts")
      .select("id, title, published_at")
      .eq("location_id", ctx.locationId)
      .order("published_at", { ascending: false })
      .limit(2),
    supabase
      .from("ik_cleaning_checklists")
      .select("id, name, timing")
      .eq("location_id", ctx.locationId)
      .not("timing", "is", null)
      .eq("is_active", true)
      .is("deleted_at", null)
      .order("timing"),
    supabase
      .from("ik_cleaning_logs")
      .select("checklist_id, done_at, created_by, completed_at")
      .eq("location_id", ctx.locationId)
      .is("deleted_at", null)
      .gte("done_at", toUtc(today))
      .order("done_at", { ascending: false }),
  ]);
  const name = (id: string | null) =>
    ctx.employees.find((e) => e.id === id)?.name ?? "Ledig vakt";
  const role = (id: string | null) =>
    ctx.roles.find((r) => r.id === id)?.name ?? "";
  const nextMonday = addDays(mondayOf(today), 7);
  const inside = (punches.data ?? []).filter((p) => !p.punched_out_at).length;

  return (
    <>
      <PageHeader
        crumbs={[dict.nav.vaktplan, dict.nav.iDag]}
        status={<OpenStatusBadge hours={store.hours} lang="nb" />}
      />
      <div className="space-y-4 p-4 sm:p-6 lg:p-8">
        <p className="text-sm text-muted first-letter:uppercase">
          {formatDayLong(new Date())}
        </p>
        <div className="grid items-start gap-4 xl:grid-cols-3">
          <Card className="p-0 xl:col-span-2">
            <div className="flex flex-wrap items-center gap-2 px-6 pt-6">
              <CardTitle>Nå på Palett</CardTitle>
              <Badge tone={inside ? "ok" : "off"}>{inside} stemplet inn</Badge>
              {(requests.count ?? 0) > 0 && (
                <Link href="/vaktplan/til-avgjorelse" className="ml-auto">
                  <Badge tone="warn">{requests.count} til avgjørelse</Badge>
                </Link>
              )}
            </div>
            {(shifts.data ?? []).length === 0 ? (
              <EmptyState
                icon={Timer}
                title="Ingen vakter i dag"
                text="Dagens vakter og stemplinger vises her."
              />
            ) : (
              <ul className="mt-4 divide-y divide-line border-t border-line">
                {shifts.data!.map((s) => {
                  const p = (punches.data ?? []).find(
                    (x) =>
                      x.shift_id === s.id ||
                      (x.employee_id === s.employee_id && !x.shift_id),
                  );
                  const away = (absent.data ?? []).find(
                    (a) => a.employee_id === s.employee_id,
                  );
                  const late =
                    !p &&
                    !away &&
                    s.employee_id &&
                    new Date(s.starts_at) < new Date();
                  const dep = ctx.departments.find(
                    (d) => d.id === s.department_id,
                  );
                  return (
                    <li
                      key={s.id}
                      className="flex items-center gap-3 px-6 py-3 text-sm"
                    >
                      <span
                        className="size-2 rounded-full"
                        style={{ background: dep?.color }}
                        aria-hidden
                      />
                      <span className="w-24 text-ink tabular">
                        {osloTime(s.starts_at)}–{osloTime(s.ends_at)}
                      </span>
                      <span className="flex-1">
                        <span className="font-medium text-ink">
                          {name(s.employee_id)}
                        </span>{" "}
                        <span className="text-muted">
                          · {role(s.staff_role_id)}
                        </span>
                      </span>
                      {p ? (
                        <span className="flex flex-wrap justify-end gap-1">
                          <Badge tone={p.punched_out_at ? "off" : "ok"}>
                            {p.punched_out_at
                              ? `Ferdig ${osloTime(p.punched_out_at)}`
                              : `Inne fra ${osloTime(p.punched_in_at)}`}
                          </Badge>
                          {(p.in_geo === "utenfor" ||
                            p.out_geo === "utenfor") && (
                            <Badge tone="warn">
                              Utenfor området (
                              {formatDistance(
                                p.out_geo === "utenfor"
                                  ? p.out_distance_m
                                  : p.in_distance_m,
                              )}
                              )
                            </Badge>
                          )}
                          {(p.in_geo === "ingen" || p.out_geo === "ingen") &&
                            p.in_geo !== "utenfor" &&
                            p.out_geo !== "utenfor" && (
                              <Badge tone="off">Uten posisjon</Badge>
                            )}
                        </span>
                      ) : away ? (
                        <Badge tone="off">
                          {ABS[away.kind]}
                          {away.status === "pending" && " (venter)"}
                        </Badge>
                      ) : late ? (
                        <Badge tone="crit">Ikke stemplet inn</Badge>
                      ) : !s.employee_id ? (
                        <Badge tone="warn">Ledig</Badge>
                      ) : (
                        <Badge tone="off">Ikke startet</Badge>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="flex flex-wrap gap-4 border-t border-line px-6 py-4 text-sm">
              <div className="flex-1">
                <p className="mb-1 font-medium text-ink">Borte i dag</p>
                {(absent.data ?? []).length === 0 ? (
                  <p className="text-muted">Ingen</p>
                ) : (
                  absent.data!.map((a) => (
                    <p key={a.employee_id} className="text-muted">
                      <Plane className="mr-1 inline size-3.5" />
                      {name(a.employee_id)} · {ABS[a.kind]}
                      {a.status === "pending" && " (venter)"}
                    </p>
                  ))
                )}
              </div>
              <div className="flex flex-col gap-1.5">
                <Link
                  className="inline-flex items-center gap-1 text-accent hover:underline"
                  href={`/vaktplan/fravaer?fra=${nextMonday}`}
                >
                  Borte neste uke <ArrowRight className="size-3.5" />
                </Link>
                <Link
                  className="inline-flex items-center gap-1 text-accent hover:underline"
                  href="/vaktplan/timelister?fane=stemplinger"
                >
                  Se alle stemplinger <ArrowRight className="size-3.5" />
                </Link>
              </div>
            </div>
          </Card>

          <div className="space-y-4">
            {(lists.data ?? []).length > 0 && (
              <Card>
                <CardTitle>Åpning og stenging</CardTitle>
                <ul className="mt-3 space-y-2 text-sm">
                  {lists.data!.map((l) => {
                    const done = (logs.data ?? []).find((g) => g.checklist_id === l.id && g.completed_at);
                    const started = !done && (logs.data ?? []).some((g) => g.checklist_id === l.id);
                    return (
                      <li key={l.id} className="flex items-center gap-2">
                        <ClipboardList className="size-4 shrink-0 text-muted" />
                        <span className="min-w-0 flex-1 truncate text-ink">{l.name}</span>
                        {done ? (
                          <Badge tone="ok"><CheckCircle2 className="size-3" /> {osloTime(done.completed_at!)}</Badge>
                        ) : started ? (
                          <Badge tone="warn">Påbegynt</Badge>
                        ) : (
                          <Badge tone="warn">Ikke tatt</Badge>
                        )}
                      </li>
                    );
                  })}
                </ul>
                <Link href="/internkontroll/ik-mat?fane=renhold" className="mt-3 inline-flex items-center gap-1 text-[13px] text-accent hover:underline">
                  Til IK-Mat <ArrowRight className="size-3.5" />
                </Link>
              </Card>
            )}
            <Card>
              <CardTitle>Lønn på Palett</CardTitle>
              <ul className="mt-4 space-y-3">
                {(periods.data ?? []).map((p) => {
                  const st = PERIOD[p.status];
                  const to = addDays(p.ends_on, 0);
                  return (
                    <li
                      key={p.id}
                      className="rounded-xl border border-line p-3 text-sm"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-ink capitalize">
                          {shortDay(p.starts_on)} – {shortDay(p.ends_on)}
                        </span>
                        <Badge tone={st.tone} className="ml-auto">
                          {p.status === "locked" && <Lock className="size-3" />}
                          {st.label}
                        </Badge>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Link
                          className={buttonClass(
                            "secondary",
                            "h-8 px-3 text-[13px]",
                          )}
                          href={`/vaktplan/timelister?fane=lonn&fra=${p.starts_on}&til=${to}`}
                        >
                          Åpne i Lønn
                        </Link>
                        <Link
                          className={buttonClass(
                            "ghost",
                            "h-8 px-3 text-[13px]",
                          )}
                          href={`/vaktplan/timelister?fra=${p.starts_on}&til=${to}`}
                        >
                          Åpne Timelister
                        </Link>
                        {p.status === "needs_lock" && ctx.canPlan && (
                          <LockButton id={p.id} />
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Card>
            {(news.data ?? []).length > 0 && (
              <Card>
                <CardTitle>Nyheter</CardTitle>
                <ul className="mt-3 space-y-2 text-sm">
                  {news.data!.map((n) => (
                    <li key={n.id} className="flex items-center gap-2">
                      <Megaphone className="size-3.5 text-muted" />
                      <span className="text-ink">{n.title}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  href="/vaktplan/nyheter"
                  className="mt-3 inline-flex items-center gap-1 text-sm text-accent hover:underline"
                >
                  Alle nyheter <ArrowRight className="size-3.5" />
                </Link>
              </Card>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
