import Link from "next/link";
import { ChevronLeft, ChevronRight, UserX } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getStaffContext } from "@/lib/data/staff";
import { addDays, formatDayLong, osloDateString } from "@/lib/format";
import { mondayOf, toUtc, weekLabel } from "@/lib/period";
import { osloDate, osloTime } from "@/lib/time";
import { PageHeader } from "@/components/shell/PageHeader";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { cn } from "@/components/ui/cn";

export const metadata = { title: "Vaktplan for avdelingen" };

/** Publisert vaktplan for avdelingen(e) den ansatte tilhører. Uten lønn og timetall. */
export default async function TeamPlanPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const ctx = await getStaffContext();
  const me = ctx.employees.find((e) => e.id === ctx.myEmployeeId) ?? null;
  const today = osloDateString();
  const monday = typeof sp.uke === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.uke) ? mondayOf(sp.uke) : mondayOf(today);
  const deps = me?.departments ?? [];

  if (!me || !deps.length) {
    return (
      <>
        <PageHeader crumbs={["Min side", "Vaktplan"]} />
        <div className="mx-auto w-full max-w-2xl p-4 sm:p-6">
          <Card className="p-0">
            <EmptyState icon={UserX} title="Du er ikke med i en avdeling" text="Be lederen din legge deg inn i en avdeling under Vaktplan → Medarbeidere." />
          </Card>
        </div>
      </>
    );
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from("shifts")
    .select("id, employee_id, staff_role_id, department_id, starts_at, ends_at")
    .eq("location_id", ctx.locationId)
    .eq("is_published", true)
    .in("department_id", deps)
    .gte("starts_at", toUtc(monday))
    .lt("starts_at", toUtc(addDays(monday, 7)))
    .order("starts_at");
  const shifts = data ?? [];
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const emp = new Map(ctx.employees.map((e) => [e.id, e]));
  const role = new Map(ctx.roles.map((r) => [r.id, r.name]));
  const dep = new Map(ctx.departments.map((d) => [d.id, d]));
  const many = deps.length > 1;
  const link = (m: string) => (m === mondayOf(today) ? "/min/vaktplan" : `/min/vaktplan?uke=${m}`);

  return (
    <>
      <PageHeader crumbs={["Min side", "Vaktplan"]} />
      <div className="mx-auto w-full max-w-2xl space-y-4 p-4 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <Link href={link(addDays(monday, -7))} className="rounded-xl border border-line bg-card p-2.5 text-muted hover:text-ink" aria-label="Forrige uke"><ChevronLeft className="size-4" /></Link>
          <div className="text-center">
            <p className="text-sm font-semibold text-ink">{weekLabel(monday)}</p>
            <p className="text-[12px] text-muted">{deps.map((d) => dep.get(d)?.name).filter(Boolean).join(", ")}</p>
          </div>
          <Link href={link(addDays(monday, 7))} className="rounded-xl border border-line bg-card p-2.5 text-muted hover:text-ink" aria-label="Neste uke"><ChevronRight className="size-4" /></Link>
        </div>

        {days.map((d) => {
          const list = shifts.filter((s) => osloDate(s.starts_at) === d);
          return (
            <Card key={d} className={cn("p-0", d === today && "ring-2 ring-accent")}>
              <p className="border-b border-line px-5 py-2.5 text-sm font-semibold text-ink first-letter:uppercase">{formatDayLong(new Date(`${d}T12:00:00Z`))}{d === today && " · i dag"}</p>
              {list.length === 0 ? (
                <p className="px-5 py-3 text-sm text-muted">Ingen vakter</p>
              ) : (
                <ul className="divide-y divide-line">
                  {list.map((s) => {
                    const e = s.employee_id ? emp.get(s.employee_id) : null;
                    const mine = s.employee_id === me.id;
                    const dp = s.department_id ? dep.get(s.department_id) : undefined;
                    return (
                      <li key={s.id} className={cn("flex items-center gap-3 px-5 py-2.5 text-sm", mine && "bg-ok-bg")}>
                        <span className="size-2 shrink-0 rounded-full" style={{ background: dp?.color }} aria-hidden />
                        <span className="w-24 shrink-0 text-ink tabular">{osloTime(s.starts_at)}–{osloTime(s.ends_at)}</span>
                        <span className="min-w-0 flex-1 truncate">
                          <span className={cn("font-medium", e ? "text-ink" : "text-warn-fg")}>{e ? (mine ? "Deg" : e.name) : "Ledig vakt"}</span>
                          <span className="text-muted">
                            {s.staff_role_id && role.get(s.staff_role_id) ? ` · ${role.get(s.staff_role_id)}` : ""}
                            {many && dp ? ` · ${dp.name}` : ""}
                          </span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          );
        })}
      </div>
    </>
  );
}
