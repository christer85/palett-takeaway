import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getStaffContext } from "@/lib/data/staff";
import { addDays, osloDateString } from "@/lib/format";
import { toUtc } from "@/lib/period";

/** Alt «Min side» trenger: egne vakter, ledige vakter i egne avdelinger, stempling, forespørsler og nyheter. */
export async function getMyPage() {
  const ctx = await getStaffContext();
  const me = ctx.employees.find((e) => e.id === ctx.myEmployeeId) ?? null;
  const supabase = await createClient();
  const today = osloDateString();
  const year = Number(today.slice(0, 4));
  if (!me) return { ctx, me, shifts: [], open: [], punch: null, requests: [], incoming: [], news: [], readNews: [] as string[], checklists: [], availability: [], absences: [], balance: null };

  const from = toUtc(today);
  const to = toUtc(addDays(today, 28));
  const [shifts, open, punch, reqs, incoming, news, avail, abs, bal, reads, lists, logs] = await Promise.all([
    supabase.from("shifts").select("id, starts_at, ends_at, break_minutes, staff_role_id, department_id, note").eq("employee_id", me.id).eq("is_published", true).gte("ends_at", from).lt("starts_at", to).order("starts_at"),
    supabase.from("shifts").select("id, starts_at, ends_at, staff_role_id, department_id").is("employee_id", null).eq("is_published", true).gte("starts_at", from).lt("starts_at", to).order("starts_at"),
    supabase.from("punches").select("id, punched_in_at").eq("employee_id", me.id).is("punched_out_at", null).eq("missing_out", false).gte("punched_in_at", toUtc(today)).order("punched_in_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("requests").select("id, kind, status, shift_id, target_employee_id, starts_on, ends_on, created_at, payload").eq("employee_id", me.id).order("created_at", { ascending: false }).limit(10),
    supabase.from("requests").select("id, employee_id, shift_id, message, payload, shifts (starts_at, ends_at)").eq("target_employee_id", me.id).eq("status", "pending"),
    supabase.from("news_posts").select("id, title, body, is_pinned, published_at, department_id").eq("location_id", ctx.locationId).order("is_pinned", { ascending: false }).order("published_at", { ascending: false }).limit(5),
    supabase.from("availability").select("id, starts_at, ends_at, reason").eq("employee_id", me.id).gte("ends_at", from).order("starts_at"),
    supabase.from("absences").select("id, kind, starts_on, ends_on, days, status, note").eq("employee_id", me.id).gte("ends_on", `${year}-01-01`).order("starts_on", { ascending: false }),
    supabase.from("vacation_balances").select("entitled_days, carried_over_days").eq("employee_id", me.id).eq("year", year).maybeSingle(),
    supabase.from("news_reads").select("news_id").eq("user_id", ctx.userId),
    // Åpnings- og stengelister (IK-Mat) og om de er tatt i dag
    supabase.from("ik_cleaning_checklists").select("id, name, area, frequency, items, is_active, sort_order, timing, weekday").eq("location_id", ctx.locationId).not("timing", "is", null).eq("is_active", true).is("deleted_at", null).order("timing").order("sort_order"),
    supabase.from("ik_cleaning_logs").select("checklist_id, done_at, created_by, completed_at, period_start, items_done").eq("location_id", ctx.locationId).is("deleted_at", null).gte("done_at", from).order("done_at", { ascending: false }),
  ]);
  const workingToday = (shifts.data ?? []).some((s) => osloDateString(new Date(s.starts_at)) === today);
  const checklists = workingToday
    ? (lists.data ?? []).map((l) => ({
        ...l,
        items: (l.items as string[]) ?? [],
        timing: l.timing as "apning" | "stenging",
        doneAt: (logs.data ?? []).find((g) => g.checklist_id === l.id && g.completed_at)?.completed_at ?? null,
        progress: ((logs.data ?? []).find((g) => g.checklist_id === l.id && !g.completed_at && g.period_start === today)?.items_done as string[] | undefined) ?? [],
      }))
    : [];
  const used = (abs.data ?? []).filter((a) => a.kind === "vacation" && a.status === "approved").reduce((n, a) => n + Number(a.days ?? 0), 0);
  const pendingDays = (abs.data ?? []).filter((a) => a.kind === "vacation" && a.status === "pending").reduce((n, a) => n + Number(a.days ?? 0), 0);
  const total = bal.data ? Number(bal.data.entitled_days) + Number(bal.data.carried_over_days) : null;

  return {
    ctx,
    me,
    shifts: shifts.data ?? [],
    open: (open.data ?? []).filter((s) => s.department_id && me.departments.includes(s.department_id)),
    punch: punch.data,
    requests: reqs.data ?? [],
    incoming: incoming.data ?? [],
    news: news.data ?? [],
    readNews: (reads.data ?? []).map((r) => r.news_id),
    checklists,
    availability: avail.data ?? [],
    absences: abs.data ?? [],
    balance: total === null ? null : { total, used, pending: pendingDays, left: total - used },
  };
}

export type MyPage = Awaited<ReturnType<typeof getMyPage>>;
