"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { DndContext, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { AlertTriangle, CalendarPlus, CheckSquare, ChevronLeft, ChevronRight, Clock, Copy, LayoutTemplate, Send, Sparkles, Tag, Trash2, UserX, X } from "lucide-react";
import type { StaffContext } from "@/lib/data/staff";
import type { WeekData } from "@/lib/data/staff";
import { addDays, formatKr, osloDateString } from "@/lib/format";
import { mondayOf, shortDay, weekLabel } from "@/lib/period";
import { formatHours, osloDate, osloTime } from "@/lib/time";
import { checkAml, laborCost, overlaps, paidMinutes, type PlanShift } from "@/lib/staff";
import { PageHeader } from "@/components/shell/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { bulkShifts, moveShift, publishWeek, copyWeek, type BulkAction } from "../actions";
import { TimeSelect } from "@/components/forms/TimeSelect";
import { ShiftDialog, type ShiftDraft } from "./ShiftDialog";
import { TemplatesDialog } from "./TemplatesDialog";
import { AutoplanDialog } from "./AutoplanDialog";

type Grouping = "employees" | "groups" | "roles";
type Row = { key: string; kind: "open" | "employee" | "role" | "header"; label: string; sub?: string; employeeId?: string | null; roleId?: string };

const ABSENCE: Record<string, string> = { vacation: "Ferie", sick: "Syk", child_sick: "Syk barn", leave: "Permisjon", other: "Fravær" };

export function PlanBoard({ ctx, week, monday, departmentId, grouping, crumbs }: { ctx: StaffContext; week: WeekData; monday: string; departmentId: string | null; grouping: Grouping; crumbs: string[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, start] = useTransition();
  const [shifts, setShifts] = useState<PlanShift[]>(week.shifts);
  const [dialog, setDialog] = useState<ShiftDraft | null>(null);
  const [panel, setPanel] = useState<"publish" | "copy" | "templates" | "autoplan" | null>(null);
  const [sel, setSel] = useState<{ r: number; c: number } | null>(null);
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [bulk, setBulk] = useState<null | "time" | "role" | "open" | "delete">(null);
  const [bulkTime, setBulkTime] = useState({ start: "10:00", end: "16:00", break_minutes: 30, role: "" });
  const altDown = useRef(false);
  const today = osloDateString();
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));

  // Nye data fra serveren erstatter lokale (optimistiske) endringer
  const [source, setSource] = useState(week.shifts);
  if (source !== week.shifts) {
    setSource(week.shifts);
    setShifts(week.shifts);
  }
  useEffect(() => {
    const down = (e: KeyboardEvent) => (altDown.current = e.altKey);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", down);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", down);
    };
  }, []);

  const go = (p: { uke?: string; avdeling?: string | null; visning?: Grouping }) => {
    const sp = new URLSearchParams();
    const m = p.uke ?? monday;
    if (m !== mondayOf(today)) sp.set("uke", m);
    const dep = p.avdeling === undefined ? departmentId : p.avdeling;
    if (dep) sp.set("avdeling", dep);
    const g = p.visning ?? grouping;
    if (g !== "employees") sp.set("visning", g);
    start(() => router.replace(`${pathname}${sp.size ? `?${sp}` : ""}`));
  };

  const deps = ctx.departments.filter((d) => ctx.managedDepartments.includes(d.id));
  const depById = new Map(ctx.departments.map((d) => [d.id, d]));
  const roleById = new Map(ctx.roles.map((r) => [r.id, r]));
  const empById = new Map(ctx.employees.map((e) => [e.id, e]));
  const wage = new Map(ctx.employees.map((e) => [e.id, e.contract?.hourly_wage_ore ?? 0]));

  const inView = (s: PlanShift) => (departmentId ? s.department_id === departmentId : !s.department_id || ctx.managedDepartments.includes(s.department_id));
  const weekShifts = shifts.filter((s) => inView(s) && osloDate(s.starts_at) >= monday && osloDate(s.starts_at) < addDays(monday, 7));
  // Vakter som slettes ved publisering vises, men telles ikke med
  const active = weekShifts.filter((s) => !s.deleted);
  const newCount = weekShifts.filter((s) => !s.is_published).length;
  const changedCount = weekShifts.filter((s) => s.is_published && s.changed).length;
  const drafts = newCount + changedCount;
  const liveShifts = useMemo(() => shifts.filter((s) => !s.deleted), [shifts]);
  const aml = useMemo(() => checkAml(liveShifts, monday, ctx.settings), [liveShifts, monday, ctx.settings]);
  // Arbeidsmiljøloven § 10-3: arbeidsplanen skal være kjent minst 14 dager før
  const limit = addDays(today, 14);
  const shortNotice = weekShifts.filter((s) => (!s.is_published || s.changed) && (osloDate(s.starts_at) < limit || (s.original && osloDate(s.original.starts_at) < limit))).length;

  const visibleEmployees = ctx.employees.filter(
    (e) => (e.is_active && (departmentId ? e.departments.includes(departmentId) : e.departments.some((d) => ctx.managedDepartments.includes(d)))) || weekShifts.some((s) => s.employee_id === e.id),
  );

  const rows: Row[] = useMemo(() => {
    const emp = (e: (typeof visibleEmployees)[number]): Row => ({
      key: `e:${e.id}`,
      kind: "employee",
      label: e.name,
      sub: e.roles.map((r) => roleById.get(r)?.name).filter(Boolean).join(", "),
      employeeId: e.id,
    });
    const open: Row = { key: "open", kind: "open", label: "Ledig vakt", employeeId: null };
    if (grouping === "roles") return ctx.roles.map((r) => ({ key: `r:${r.id}`, kind: "role" as const, label: r.name, roleId: r.id }));
    if (grouping === "groups") {
      const out: Row[] = [open];
      for (const g of ctx.groups) {
        const members = visibleEmployees.filter((e) => e.groups.includes(g.id));
        if (!members.length) continue;
        out.push({ key: `h:${g.id}`, kind: "header", label: g.name });
        out.push(...members.map(emp).map((r) => ({ ...r, key: `${r.key}:${g.id}` })));
      }
      const rest = visibleEmployees.filter((e) => !e.groups.length);
      if (rest.length) out.push({ key: "h:none", kind: "header", label: "Uten gruppe" }, ...rest.map(emp));
      return out;
    }
    return [open, ...visibleEmployees.map(emp)];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grouping, ctx, departmentId, weekShifts.length]);

  const cellShifts = (row: Row, day: string) =>
    weekShifts.filter(
      (s) =>
        osloDate(s.starts_at) === day &&
        (row.kind === "role" ? s.staff_role_id === row.roleId : row.kind === "open" ? s.employee_id === null : s.employee_id === row.employeeId),
    );

  const unavailableOn = (empId: string, day: string) =>
    week.availability.filter(
      (a) => a.employee_id === empId && osloDate(a.starts_at) <= day && (osloDate(a.ends_at) > day || (osloDate(a.ends_at) === day && osloTime(a.ends_at) !== "00:00")),
    );
  const absentOn = (empId: string, day: string) => week.absences.find((a) => a.employee_id === empId && a.status !== "rejected" && a.starts_on <= day && a.ends_on >= day);

  const conflicts = (s: PlanShift) => {
    const out = [...(aml.byShift.get(s.id) ?? [])];
    if (s.employee_id) {
      if (week.availability.some((a) => a.employee_id === s.employee_id && overlaps(a.starts_at, a.ends_at, s.starts_at, s.ends_at))) out.unshift("Den ansatte er utilgjengelig");
      const abs = absentOn(s.employee_id, osloDate(s.starts_at));
      if (abs) out.unshift(`Den ansatte har ${ABSENCE[abs.kind]?.toLowerCase() ?? "fravær"}`);
    }
    return out;
  };

  const newShift = (row: Row, day: string) => {
    if (row.kind === "header") return;
    const e = row.employeeId ? empById.get(row.employeeId) : null;
    const dep = departmentId ?? (e?.primaryDepartment && ctx.managedDepartments.includes(e.primaryDepartment) ? e.primaryDepartment : deps[0]?.id);
    setDialog({
      employee_id: row.kind === "role" ? null : row.employeeId ?? null,
      staff_role_id: row.roleId ?? e?.roles[0] ?? null,
      department_id: dep ?? "",
      date: day,
      start: "10:00",
      end: "16:00",
      break_minutes: 30,
      note: "",
    });
  };
  const editShift = (s: PlanShift) => {
    if (picking) {
      setPicked((p) => {
        const n = new Set(p);
        if (n.has(s.id)) n.delete(s.id);
        else n.add(s.id);
        return n;
      });
      return;
    }
    setDialog({ id: s.id, employee_id: s.employee_id, staff_role_id: s.staff_role_id, department_id: s.department_id ?? "", date: osloDate(s.starts_at), start: osloTime(s.starts_at), end: osloTime(s.ends_at), break_minutes: s.break_minutes, note: s.note ?? "", is_published: s.is_published, changed: s.changed, deleted: s.deleted, original: s.original });
  };
  const stopPicking = () => {
    setPicking(false);
    setPicked(new Set());
    setBulk(null);
  };
  const runBulk = (action: BulkAction) =>
    start(async () => {
      const r = await bulkShifts([...picked], action);
      toast(r.message ?? "", r.ok ? "ok" : "error");
      if (r.ok) stopPicking();
      router.refresh();
    });

  // Dra-og-slipp (hold Alt/Option for å kopiere)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  async function onDragEnd(e: DragEndEvent) {
    if (!e.over) return;
    const [rowKey, day] = String(e.over.id).split("|");
    const row = rows.find((r) => r.key === rowKey);
    const s = shifts.find((x) => x.id === e.active.id);
    if (!row || !s || s.deleted || row.kind === "header") return;
    const employeeId = row.kind === "role" ? undefined : (row.employeeId ?? null);
    if (osloDate(s.starts_at) === day && (employeeId === undefined || employeeId === s.employee_id)) return;
    const copy = altDown.current;
    if (!copy) {
      const shiftDays = Math.round((Date.parse(day) - Date.parse(osloDate(s.starts_at))) / 86400000);
      const move = (iso: string) => new Date(new Date(iso).getTime() + shiftDays * 86400000).toISOString();
      setShifts((list) => list.map((x) => (x.id === s.id ? { ...x, starts_at: move(x.starts_at), ends_at: move(x.ends_at), employee_id: employeeId === undefined ? x.employee_id : employeeId, changed: x.is_published ? true : x.changed, original: x.is_published ? (x.original ?? { employee_id: x.employee_id, starts_at: x.starts_at, ends_at: x.ends_at }) : null } : x)));
    }
    const res = await moveShift(s.id, day, employeeId, copy);
    toast(res.message ?? "", res.ok ? "ok" : "error");
    if (!res.ok) setShifts(week.shifts);
    router.refresh();
  }

  // Tastatur: piltaster flytter markeringen, Enter åpner
  const bodyRows = rows.filter((r) => r.kind !== "header");
  function onKeyDown(e: React.KeyboardEvent) {
    if (dialog || panel) return;
    const cur = sel ?? { r: 0, c: 0 };
    const move = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key] as [number, number] | undefined;
    if (move) {
      e.preventDefault();
      setSel({ r: Math.min(bodyRows.length - 1, Math.max(0, cur.r + move[0])), c: Math.min(6, Math.max(0, cur.c + move[1])) });
    } else if (e.key === "Enter" && sel) {
      e.preventDefault();
      const row = bodyRows[sel.r];
      const first = cellShifts(row, days[sel.c])[0];
      if (first) editShift(first);
      else newShift(row, days[sel.c]);
    }
  }

  const dayMinutes = (day: string) => active.filter((s) => osloDate(s.starts_at) === day && s.employee_id).reduce((n, s) => n + paidMinutes(s), 0);
  const dayCost = (day: string) => laborCost(active.filter((s) => osloDate(s.starts_at) === day), wage);
  const weekCost = laborCost(active, wage);
  const budget = ctx.settings.weekly_labor_budget_ore;
  const budgetTone = !budget ? "off" : weekCost > budget ? "crit" : weekCost > budget * 0.9 ? "warn" : "ok";
  const openCount = active.filter((s) => !s.employee_id).length;

  if (!ctx.canPlan) {
    return (
      <>
        <PageHeader crumbs={crumbs} />
        <div className="p-8 text-sm text-muted">Du leder ingen avdelinger. Se din egen plan under «Min side».</div>
      </>
    );
  }

  return (
    <>
      <PageHeader
        crumbs={crumbs}
        actions={
          <>
            <select aria-label="Avdeling" value={departmentId ?? ""} onChange={(e) => go({ avdeling: e.target.value || null })} className={cn(inputClass.replace("w-full", "w-auto"), "h-9 pr-8 text-[13px]")}>
              {deps.length > 1 && <option value="">Alle avdelinger</option>}
              {deps.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
            <div className="flex items-center rounded-xl border border-line bg-card">
              <button onClick={() => go({ uke: addDays(monday, -7) })} className="rounded-l-xl p-2 text-muted hover:bg-card-muted" aria-label="Forrige uke"><ChevronLeft className="size-4" /></button>
              <span className="px-2 text-[13px] font-medium text-ink tabular">{weekLabel(monday)}</span>
              <button onClick={() => go({ uke: addDays(monday, 7) })} className="p-2 text-muted hover:bg-card-muted" aria-label="Neste uke"><ChevronRight className="size-4" /></button>
              <button onClick={() => go({ uke: mondayOf(today) })} className="rounded-r-xl border-l border-line px-3 py-2 text-[13px] text-ink hover:bg-card-muted">I dag</button>
            </div>
            <Button variant="primary" onClick={() => setPanel("publish")} disabled={!drafts}>
              <Send className="size-4" />
              Publiser{drafts ? ` (${drafts})` : ""}
            </Button>
          </>
        }
      />

      <div className={cn("space-y-3 p-4 sm:p-6 lg:p-8", pending && "opacity-60")}>
        {/* Verktøylinje */}
        <div className="flex flex-wrap items-center gap-2">
          <div role="radiogroup" aria-label="Gruppering" className="flex rounded-xl border border-line bg-card p-0.5">
            {(
              [
                ["employees", "Medarbeidere"],
                ["groups", "Grupper"],
                ["roles", "Funksjoner"],
              ] as const
            ).map(([k, l]) => (
              <button key={k} role="radio" aria-checked={grouping === k} onClick={() => go({ visning: k })} className={cn("h-8 rounded-[10px] px-3 text-[13px]", grouping === k ? "bg-accent text-accent-text" : "text-muted hover:text-ink")}>
                {l}
              </button>
            ))}
          </div>
          <Button variant="ghost" onClick={() => setPanel("autoplan")} disabled={!openCount}>
            <Sparkles className="size-4" /> Autoplanlegg{openCount ? ` (${openCount} ledige)` : ""}
          </Button>
          <Button variant="ghost" onClick={() => setPanel("copy")}><Copy className="size-4" /> Kopier uke</Button>
          <Button variant="ghost" onClick={() => setPanel("templates")}><LayoutTemplate className="size-4" /> Maler</Button>
          <Button variant={picking ? "primary" : "ghost"} onClick={() => (picking ? stopPicking() : setPicking(true))} aria-pressed={picking}>
            <CheckSquare className="size-4" /> {picking ? "Ferdig å velge" : "Velg flere"}
          </Button>
          <div className="ml-auto flex items-center gap-2 text-[13px]">
            <span className="text-muted">Lønnskostnad</span>
            <Badge tone={budgetTone}>
              {formatKr(Math.round(weekCost / 100) * 100)}
              {budget ? ` av ${formatKr(budget)}` : ""}
            </Badge>
          </div>
        </div>

        {shortNotice > 0 && (
          <p className="flex items-start gap-2 rounded-xl bg-warn-bg px-3 py-2 text-[13px] text-warn-fg" role="status">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <span>
              {shortNotice} {shortNotice === 1 ? "upublisert vakt eller endring gjelder" : "upubliserte vakter eller endringer gjelder"} de neste 14 dagene. Arbeidsplanen skal være kjent minst 14 dager før (arbeidsmiljøloven § 10-3). Avtal kortvarsel med de ansatte det gjelder.
            </span>
          </p>
        )}
        {picking && <p className="text-[13px] text-muted">Trykk på vaktene du vil endre. {picked.size} valgt.</p>}

        {/* Rutenett */}
        <DndContext id="plan" sensors={sensors} onDragEnd={onDragEnd}>
          <div className="overflow-x-auto rounded-[var(--radius-card)] border border-line bg-card" tabIndex={0} onKeyDown={onKeyDown} aria-label="Vaktplan. Bruk piltastene for å flytte, Enter for å åpne.">
            <div className="grid min-w-[1040px]" style={{ gridTemplateColumns: "200px repeat(7, minmax(118px, 1fr)) 84px" }}>
              <div className="sticky left-0 z-10 border-b border-line bg-card-muted px-4 py-2.5 text-[12px] font-medium text-muted">
                {grouping === "roles" ? "Funksjon" : "Medarbeider"}
              </div>
              {days.map((d) => (
                <div key={d} className={cn("border-b border-l border-line px-3 py-2.5 text-[12px] font-medium capitalize", d === today ? "bg-ok-bg text-ok-fg" : "bg-card-muted text-muted")}>
                  {shortDay(d)}
                </div>
              ))}
              <div className="border-b border-l border-line bg-card-muted px-3 py-2.5 text-right text-[12px] font-medium text-muted">Uke</div>

              {rows.map((row) => {
                if (row.kind === "header")
                  return (
                    <div key={row.key} className="col-span-9 border-b border-line bg-surface px-4 py-1.5 text-[11px] font-semibold tracking-wider text-muted uppercase">
                      {row.label}
                    </div>
                  );
                const ri = bodyRows.indexOf(row);
                const empWarn = row.employeeId ? aml.byEmployee.get(row.employeeId) : undefined;
                const rowMinutes = active.filter((s) => (row.kind === "role" ? s.staff_role_id === row.roleId : row.kind === "open" ? !s.employee_id : s.employee_id === row.employeeId)).reduce((n, s) => n + paidMinutes(s), 0);
                return (
                  <div key={row.key} className="contents">
                    <div className={cn("sticky left-0 z-10 flex items-center gap-2 border-b border-line bg-card px-4 py-2", row.kind === "open" && "bg-warn-bg/40")}>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5 truncate text-[13px] font-medium text-ink">
                          {row.kind === "open" && <UserX className="size-3.5 text-warn-fg" />}
                          {row.label}
                        </span>
                        {row.sub && <span className="block truncate text-[11px] text-muted">{row.sub}</span>}
                      </span>
                      {empWarn && (
                        <span title={empWarn.join("\n")} aria-label={empWarn.join(". ")}>
                          <AlertTriangle className="size-4 text-crit-fg" />
                        </span>
                      )}
                    </div>
                    {days.map((day, ci) => {
                      const un = row.employeeId ? unavailableOn(row.employeeId, day) : [];
                      const abs = row.employeeId ? absentOn(row.employeeId, day) : undefined;
                      return (
                        <Cell
                          key={day}
                          id={`${row.key}|${day}`}
                          selected={sel?.r === ri && sel?.c === ci}
                          tone={abs ? "absent" : un.length ? "unavailable" : row.kind === "open" ? "open" : undefined}
                          label={abs ? ABSENCE[abs.kind] : un.length ? `Utilgjengelig${un[0].reason ? ` · ${un[0].reason}` : ""}` : undefined}
                          onAdd={() => {
                            setSel({ r: ri, c: ci });
                            newShift(row, day);
                          }}
                        >
                          {cellShifts(row, day).map((s) => (
                            <ShiftCard
                              key={s.id}
                              s={s}
                              title={row.kind === "role" ? (s.employee_id ? empById.get(s.employee_id)?.first_name ?? "?" : "Ledig") : s.staff_role_id ? roleById.get(s.staff_role_id)?.name ?? "" : ""}
                              color={s.department_id ? depById.get(s.department_id)?.color : undefined}
                              warnings={s.deleted ? [] : conflicts(s)}
                              onOpen={() => editShift(s)}
                              picking={picking}
                              picked={picked.has(s.id)}
                            />
                          ))}
                        </Cell>
                      );
                    })}
                    <div className="border-b border-l border-line px-3 py-2 text-right text-[13px] font-medium text-ink tabular">{rowMinutes ? formatHours(rowMinutes) : "–"}</div>
                  </div>
                );
              })}

              {/* Summer per dag */}
              <div className="sticky left-0 z-10 bg-card-muted px-4 py-2.5 text-[12px] font-semibold text-ink">Sum per dag</div>
              {days.map((d) => (
                <div key={d} className="border-l border-line bg-card-muted px-3 py-2.5 text-[12px] tabular">
                  <span className="block font-semibold text-ink">{formatHours(dayMinutes(d))}</span>
                  <span className="text-muted">{formatKr(Math.round(dayCost(d) / 100) * 100)}</span>
                </div>
              ))}
              <div className="border-l border-line bg-card-muted px-3 py-2.5 text-right text-[12px] font-semibold text-ink tabular">
                {formatHours(days.reduce((n, d) => n + dayMinutes(d), 0))}
              </div>
            </div>
          </div>
        </DndContext>
        <p className="text-[12px] text-muted">
          Klikk i en celle for ny vakt · dra for å flytte (hold Alt/Option for å kopiere) · piltaster og Enter · stiplet kant = ikke publisert · gul = endret, de ansatte ser den gamle vakten til du publiserer
        </p>
      </div>

      {picking && picked.size > 0 && (
        <div className="fixed inset-x-0 bottom-4 z-30 flex justify-center px-4">
          <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-line bg-card p-2 shadow-lg">
            <span className="px-2 text-sm font-medium text-ink">{picked.size} valgt</span>
            <Button variant="ghost" onClick={() => setBulk("time")}><Clock className="size-4" /> Tid</Button>
            <Button variant="ghost" onClick={() => setBulk("role")}><Tag className="size-4" /> Funksjon</Button>
            <Button variant="ghost" onClick={() => setBulk("open")}><UserX className="size-4" /> Gjør ledige</Button>
            <Button variant="ghost" className="text-crit-fg" onClick={() => setBulk("delete")}><Trash2 className="size-4" /> Slett</Button>
            <button onClick={stopPicking} className="rounded-lg p-2 text-muted hover:text-ink" aria-label="Avbryt valg"><X className="size-4" /></button>
          </div>
        </div>
      )}

      <Modal open={bulk === "time"} onClose={() => setBulk(null)} title={`Endre tid på ${picked.size} vakter`}>
        <div className="flex flex-wrap items-end gap-2">
          <TimeSelect value={bulkTime.start} onChange={(x) => setBulkTime({ ...bulkTime, start: x })} label="Start" />
          <TimeSelect value={bulkTime.end} onChange={(x) => setBulkTime({ ...bulkTime, end: x })} label="Slutt" />
          <label className="text-sm">
            <span className="mb-1 block font-medium text-ink">Pause</span>
            <select className={cn(inputClass, "w-24")} value={bulkTime.break_minutes} onChange={(e) => setBulkTime({ ...bulkTime, break_minutes: Number(e.target.value) })}>
              {[0, 15, 30, 45, 60].map((m) => <option key={m} value={m}>{m} min</option>)}
            </select>
          </label>
        </div>
        {ctx.shiftTypes.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {ctx.shiftTypes.map((t) => (
              <button key={t.id} type="button" onClick={() => setBulkTime({ ...bulkTime, start: t.start, end: t.end, break_minutes: t.break_minutes })} className="h-8 rounded-full border border-line px-3 text-[13px] text-ink hover:bg-card-muted">
                {t.name} <span className="text-muted">{t.start}–{t.end}</span>
              </button>
            ))}
          </div>
        )}
        <p className="mt-3 text-[13px] text-muted">Hver vakt beholder sin dato.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={() => setBulk(null)}>Avbryt</Button>
          <Button variant="primary" disabled={pending || bulkTime.start === bulkTime.end} onClick={() => runBulk({ kind: "time", start: bulkTime.start, end: bulkTime.end, break_minutes: bulkTime.break_minutes })}>Endre tid</Button>
        </div>
      </Modal>
      <Modal open={bulk === "role"} onClose={() => setBulk(null)} title={`Endre funksjon på ${picked.size} vakter`}>
        <select className={inputClass} value={bulkTime.role} onChange={(e) => setBulkTime({ ...bulkTime, role: e.target.value })} aria-label="Funksjon">
          <option value="">Ingen funksjon</option>
          {ctx.roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={() => setBulk(null)}>Avbryt</Button>
          <Button variant="primary" disabled={pending} onClick={() => runBulk({ kind: "role", staff_role_id: bulkTime.role || null })}>Endre funksjon</Button>
        </div>
      </Modal>
      <Modal open={bulk === "open"} onClose={() => setBulk(null)} title={`Gjøre ${picked.size} vakter ledige?`}>
        <p className="text-sm text-muted">De ansatte fjernes fra vaktene. De får beskjed når du publiserer.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={() => setBulk(null)}>Avbryt</Button>
          <Button variant="primary" disabled={pending} onClick={() => runBulk({ kind: "open" })}>Gjør ledige</Button>
        </div>
      </Modal>
      <Modal open={bulk === "delete"} onClose={() => setBulk(null)} title={`Slette ${picked.size} vakter?`}>
        <p className="text-sm text-muted">Utkast slettes med en gang. Publiserte vakter slettes når du publiserer, og de ansatte får da beskjed.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={() => setBulk(null)}>Avbryt</Button>
          <Button variant="primary" disabled={pending} onClick={() => runBulk({ kind: "delete" })}><Trash2 className="size-4" /> Slett</Button>
        </div>
      </Modal>

      {dialog && <ShiftDialog draft={dialog} ctx={ctx} shifts={liveShifts} availability={week.availability} absences={week.absences} onClose={() => setDialog(null)} onSaved={() => { setDialog(null); router.refresh(); }} />}

      <Modal open={panel === "publish"} onClose={() => setPanel(null)} title="Publisere vaktplanen?">
        <p className="text-sm text-muted">
          {weekLabel(monday)}{departmentId ? ` (${depById.get(departmentId)?.name})` : ""}:{" "}
          {[newCount && `${newCount} ${newCount === 1 ? "ny vakt" : "nye vakter"}`, changedCount && `${changedCount} ${changedCount === 1 ? "endring" : "endringer"}`].filter(Boolean).join(" og ")}.
          {" "}Bare de som berøres får varsel, med hva som er nytt eller endret.
        </p>
        {openCount > 0 && <p className="mt-2 text-sm text-warn-fg">{openCount} ledige vakter publiseres også, så ansatte kan se dem.</p>}
        {shortNotice > 0 && (
          <p className="mt-2 flex gap-1.5 text-sm text-warn-fg">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            {shortNotice} av dem gjelder de neste 14 dagene. Sjekk at de ansatte er enige.
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={() => setPanel(null)}>Avbryt</Button>
          <Button variant="primary" onClick={() => start(async () => { const r = await publishWeek(monday, departmentId); toast(r.message ?? "", r.ok ? "ok" : "error"); setPanel(null); router.refresh(); })}>
            <Send className="size-4" /> Publiser
          </Button>
        </div>
      </Modal>

      <Modal open={panel === "copy"} onClose={() => setPanel(null)} title="Kopiere uka?">
        <p className="text-sm text-muted">Alle vakter i {weekLabel(monday)} kopieres til {weekLabel(addDays(monday, 7))} som utkast. Vakter som allerede ligger der, beholdes.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={() => setPanel(null)}>Avbryt</Button>
          <Button variant="primary" onClick={() => start(async () => { const r = await copyWeek(monday, departmentId, addDays(monday, 7)); toast(r.message ?? "", r.ok ? "ok" : "error"); setPanel(null); if (r.ok) go({ uke: addDays(monday, 7) }); })}>
            <CalendarPlus className="size-4" /> Kopier til neste uke
          </Button>
        </div>
      </Modal>

      {panel === "templates" && <TemplatesDialog templates={week.templates} monday={monday} departmentId={departmentId} onClose={() => setPanel(null)} />}
      {panel === "autoplan" && (
        <AutoplanDialog ctx={ctx} shifts={liveShifts}
  open={active.filter((s) => !s.employee_id)} week={week} monday={monday} onClose={() => setPanel(null)} />
      )}
    </>
  );
}

function Cell({ id, children, onAdd, tone, label, selected }: { id: string; children: React.ReactNode; onAdd: () => void; tone?: "unavailable" | "absent" | "open"; label?: string; selected?: boolean }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      onClick={(e) => e.target === e.currentTarget && onAdd()}
      className={cn(
        "group relative min-h-[64px] cursor-pointer space-y-1 border-b border-l border-line p-1.5 transition-colors hover:bg-card-muted/60",
        tone === "unavailable" && "bg-crit-bg/60",
        tone === "absent" && "bg-off-bg/70",
        tone === "open" && "bg-warn-bg/25",
        isOver && "bg-ok-bg ring-2 ring-accent ring-inset",
        selected && "ring-2 ring-ring ring-inset",
      )}
    >
      {label && <p className={cn("pointer-events-none px-1 text-[11px] font-medium", tone === "unavailable" ? "text-crit-fg" : "text-off-fg")}>{label}</p>}
      {children}
    </div>
  );
}

function ShiftCard({ s, title, color, warnings, onOpen, picking, picked }: { s: PlanShift; title: string; color?: string; warnings: string[]; onOpen: () => void; picking: boolean; picked: boolean }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: s.id, disabled: picking || s.deleted });
  const status = s.deleted ? " · slettes" : s.changed ? " · endret" : !s.is_published ? " · utkast" : "";
  return (
    <button
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      onClick={onOpen}
      aria-pressed={picking ? picked : undefined}
      title={warnings.join("\n") || undefined}
      style={{ transform: transform ? `translate(${transform.x}px, ${transform.y}px)` : undefined, borderLeftColor: color }}
      className={cn(
        "relative block w-full rounded-lg border border-l-4 bg-card px-2 py-1 text-left text-[12px] shadow-sm",
        s.is_published && !s.changed ? "border-line" : "border-dashed border-muted/50",
        s.changed && !s.deleted && "border-warn-fg bg-warn-bg/40",
        s.deleted && "opacity-50",
        warnings.length > 0 && "border-crit-fg bg-crit-bg/50",
        picked && "ring-2 ring-accent",
        isDragging && "z-20 shadow-lg",
      )}
    >
      <span className={cn("flex items-center gap-1 font-semibold text-ink tabular", s.deleted && "line-through")}>
        {osloTime(s.starts_at)}–{osloTime(s.ends_at)}
        {warnings.length > 0 && <AlertTriangle className="size-3 text-crit-fg" aria-label={warnings.join(". ")} />}
      </span>
      <span className="block truncate text-muted">{title}{status}</span>
    </button>
  );
}
