"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { IdCard, KeyRound, Loader2, Plus, Search } from "lucide-react";
import type { StaffContext, StaffEmployee } from "@/lib/data/staff";
import { formatKr, formatPhone, oreToInput, parseKr } from "@/lib/format";
import { PageHeader } from "@/components/shell/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Sheet } from "@/components/ui/Sheet";
import { Switch } from "@/components/ui/Switch";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { saveEmployee, type EmployeeInput } from "./actions";

type Balance = { employee_id: string; entitled_days: number; carried_over_days: number };

export function EmployeesView({ crumbs, ctx, balances, access }: { crumbs: string[]; ctx: StaffContext; balances: Balance[]; access: { phone: string | null; email: string | null; role: string }[] }) {
  const [q, setQ] = useState("");
  const [dep, setDep] = useState("");
  const [group, setGroup] = useState("");
  const [status, setStatus] = useState<"active" | "inactive" | "all">("active");
  const [editing, setEditing] = useState<StaffEmployee | "new" | null>(null);
  const depName = (id: string) => ctx.departments.find((d) => d.id === id)?.name ?? "";
  const roleName = (id: string) => ctx.roles.find((r) => r.id === id)?.name ?? "";

  const list = useMemo(
    () =>
      ctx.employees.filter((e) => {
        if (status === "active" && !e.is_active) return false;
        if (status === "inactive" && e.is_active) return false;
        if (dep && !e.departments.includes(dep)) return false;
        if (group && !e.groups.includes(group)) return false;
        const s = q.trim().toLowerCase();
        return !s || `${e.name} ${e.phone ?? ""} ${e.email ?? ""} ${e.tripletex_no ?? ""}`.toLowerCase().includes(s);
      }),
    [ctx.employees, q, dep, group, status],
  );
  const selectClass = cn(inputClass.replace("w-full", "w-auto"), "h-9 pr-8 text-[13px]");

  return (
    <>
      <PageHeader crumbs={crumbs} actions={ctx.canPlan && <Button variant="primary" onClick={() => setEditing("new")}><Plus className="size-4" /> Ny medarbeider</Button>} />
      <div className="space-y-4 p-4 sm:p-6 lg:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
            <input type="search" className={cn(inputClass, "h-9 w-56 pl-9 text-[13px]")} placeholder="Søk navn, telefon, ansattnr." value={q} onChange={(e) => setQ(e.target.value)} aria-label="Søk" />
          </div>
          <select aria-label="Avdeling" className={selectClass} value={dep} onChange={(e) => setDep(e.target.value)}>
            <option value="">Alle avdelinger</option>
            {ctx.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <select aria-label="Gruppe" className={selectClass} value={group} onChange={(e) => setGroup(e.target.value)}>
            <option value="">Alle grupper</option>
            {ctx.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
          <select aria-label="Status" className={selectClass} value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
            <option value="active">Aktive</option>
            <option value="inactive">Deaktiverte</option>
            <option value="all">Alle</option>
          </select>
          <span className="ml-auto text-[13px] text-muted">{list.length} medarbeidere</span>
        </div>

        {list.length === 0 ? (
          <Card className="p-0"><EmptyState icon={IdCard} title="Ingen medarbeidere" text="Legg til medarbeidere med avdeling, funksjon og timelønn." /></Card>
        ) : (
          <>
            <Card className="hidden overflow-hidden p-0 md:block">
              <table className="w-full text-[13px]">
                <thead className="border-b border-line bg-card-muted text-left text-muted">
                  <tr>{["Navn", "Telefon", "Avdelinger", "Funksjoner", "Type", "Timelønn", "Ansattnr.", "Status"].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {list.map((e) => (
                    <tr key={e.id} className="cursor-pointer hover:bg-card-muted" onClick={() => setEditing(e)}>
                      <td className="px-4 py-3 font-medium text-ink"><button className="hover:underline" onClick={() => setEditing(e)}>{e.name}</button></td>
                      <td className="px-4 py-3 tabular">{formatPhone(e.phone)}</td>
                      <td className="px-4 py-3">{e.departments.map(depName).join(", ")}</td>
                      <td className="px-4 py-3 text-muted">{e.roles.map(roleName).join(", ")}</td>
                      <td className="px-4 py-3">{e.contract ? (e.contract.employment_type === "fixed" ? `Fast ${e.contract.position_pct} %` : "Timelønnet") : "–"}</td>
                      <td className="px-4 py-3 tabular">{e.contract ? formatKr(e.contract.hourly_wage_ore) : "–"}</td>
                      <td className="px-4 py-3 tabular">{e.tripletex_no ?? <Badge tone="crit">Mangler</Badge>}</td>
                      <td className="px-4 py-3">
                        <span className="flex items-center gap-1.5">
                          <Badge tone={e.is_active ? "ok" : "off"}>{e.is_active ? "Aktiv" : "Deaktivert"}</Badge>
                          {e.user_id && <KeyRound className="size-3.5 text-muted" aria-label="Har innlogging" />}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
            <ul className="space-y-2 md:hidden">
              {list.map((e) => (
                <li key={e.id}>
                  <button onClick={() => setEditing(e)} className="w-full rounded-[var(--radius-card)] border border-line bg-card p-4 text-left">
                    <span className="flex items-center gap-2 font-medium text-ink">{e.name}<Badge tone={e.is_active ? "ok" : "off"} className="ml-auto">{e.is_active ? "Aktiv" : "Deaktivert"}</Badge></span>
                    <span className="mt-1 block text-[13px] text-muted">{e.departments.map(depName).join(", ")} · {e.roles.map(roleName).join(", ")}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      {editing && (
        <EmployeeSheet
          employee={editing === "new" ? null : editing}
          ctx={ctx}
          balance={editing === "new" ? undefined : balances.find((b) => b.employee_id === editing.id)}
          hasLogin={editing !== "new" && (!!editing.user_id || access.some((a) => (!!a.phone && a.phone === editing.phone) || (!!a.email && !!editing.email && a.email.toLowerCase() === editing.email.toLowerCase())))}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

function EmployeeSheet({ employee: e, ctx, balance, hasLogin, onClose }: { employee: StaffEmployee | null; ctx: StaffContext; balance?: Balance; hasLogin: boolean; onClose: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const nextNo = String(Math.max(1000, ...ctx.employees.map((x) => Number(x.tripletex_no) || 0)) + 1);
  const [v, setV] = useState({
    first_name: e?.first_name ?? "",
    last_name: e?.last_name ?? "",
    phone: e?.phone ? e.phone.replace(/^47/, "") : "",
    email: e?.email ?? "",
    started_on: e?.started_on ?? "",
    tripletex_no: e?.tripletex_no ?? nextNo,
    employment_type: (e?.contract?.employment_type ?? "hourly") as "fixed" | "hourly",
    position_pct: e?.contract?.position_pct ?? 0,
    wage: e?.contract ? oreToInput(e.contract.hourly_wage_ore) : "",
    primary_department: e?.primaryDepartment ?? ctx.managedDepartments[0] ?? "",
    departments: e?.departments ?? (ctx.managedDepartments[0] ? [ctx.managedDepartments[0]] : []),
    roles: e?.roles ?? [],
    groups: e?.groups ?? [],
    is_active: e?.is_active ?? true,
    give_login: !hasLogin && ctx.isAdmin,
    vacation_days: Number(balance?.entitled_days ?? 25),
    carried_over_days: Number(balance?.carried_over_days ?? 0),
  });
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => setV((x) => ({ ...x, [k]: val }));
  const toggle = (k: "departments" | "roles" | "groups", id: string) => set(k, v[k].includes(id) ? v[k].filter((x) => x !== id) : [...v[k], id]);
  const wageOre = parseKr(v.wage || "0");
  const canEdit = ctx.canPlan;

  const save = () =>
    start(async () => {
      setError(null);
      if (wageOre === null) return setError("Ugyldig timelønn.");
      const input: EmployeeInput = { ...v, id: e?.id, hourly_wage_ore: wageOre };
      const r = await saveEmployee(input);
      if (!r.ok) return setError(r.message ?? "Kunne ikke lagre.");
      toast(r.message ?? "Lagret.");
      router.refresh();
      onClose();
    });

  const Chip = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) => (
    <button type="button" onClick={onClick} disabled={!canEdit} aria-pressed={on} className={cn("h-8 rounded-full border px-3 text-[13px]", on ? "border-accent bg-ok-bg text-ok-fg" : "border-line text-muted hover:text-ink")}>
      {children}
    </button>
  );

  return (
    <Sheet
      open
      onClose={onClose}
      title={e ? e.name : "Ny medarbeider"}
      subtitle={e ? (hasLogin ? "Har innlogging" : "Har ikke innlogging ennå") : "Én person, én avtale"}
      footer={
        canEdit ? (
          <>
            {error && <p role="alert" className="text-sm text-crit-fg">{error}</p>}
            <div className="ml-auto flex gap-2">
              <Button onClick={onClose}>Avbryt</Button>
              <Button variant="primary" onClick={save} disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />}Lagre</Button>
            </div>
          </>
        ) : undefined
      }
    >
      <fieldset disabled={!canEdit} className="space-y-5">
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm"><span className="mb-1 block font-medium text-ink">Fornavn</span><input className={inputClass} value={v.first_name} onChange={(x) => set("first_name", x.target.value)} /></label>
          <label className="text-sm"><span className="mb-1 block font-medium text-ink">Etternavn</span><input className={inputClass} value={v.last_name} onChange={(x) => set("last_name", x.target.value)} /></label>
          <label className="text-sm"><span className="mb-1 block font-medium text-ink">Mobil</span><div className="flex items-center rounded-xl border border-line"><span className="px-3 text-sm text-muted">+47</span><input className="h-10 flex-1 bg-transparent pr-3 text-sm outline-none" inputMode="tel" value={v.phone} onChange={(x) => set("phone", x.target.value)} /></div></label>
          <label className="text-sm"><span className="mb-1 block font-medium text-ink">E-post</span><input type="email" className={inputClass} value={v.email} onChange={(x) => set("email", x.target.value)} /></label>
          <label className="text-sm"><span className="mb-1 block font-medium text-ink">Ansatt fra</span><input type="date" className={inputClass} value={v.started_on} onChange={(x) => set("started_on", x.target.value)} /></label>
          <label className="text-sm"><span className="mb-1 block font-medium text-ink">Tripletex-ansattnr.</span><input className={inputClass} inputMode="numeric" value={v.tripletex_no} onChange={(x) => set("tripletex_no", x.target.value)} required /></label>
        </div>

        <fieldset>
          <legend className="mb-2 text-sm font-medium text-ink">Avtale</legend>
          <div className="grid grid-cols-3 gap-3">
            <select aria-label="Ansettelsestype" className={inputClass} value={v.employment_type} onChange={(x) => set("employment_type", x.target.value as "fixed" | "hourly")}>
              <option value="fixed">Fast</option>
              <option value="hourly">Timelønnet</option>
            </select>
            <div className="relative"><input aria-label="Stillingsprosent" type="number" min={0} max={100} className={cn(inputClass, "pr-8")} value={v.position_pct} onChange={(x) => set("position_pct", Number(x.target.value))} /><span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted">%</span></div>
            <div className="relative"><input aria-label="Timelønn" inputMode="decimal" className={cn(inputClass, "pr-14")} value={v.wage} onChange={(x) => set("wage", x.target.value)} placeholder="215" /><span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted">kr/t</span></div>
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-sm font-medium text-ink">Avdelinger</legend>
          <div className="flex flex-wrap gap-2">
            {ctx.departments.map((d) => <Chip key={d.id} on={v.departments.includes(d.id)} onClick={() => toggle("departments", d.id)}>{d.name}{v.primary_department === d.id && " · hoved"}</Chip>)}
          </div>
          {v.departments.length > 1 && (
            <select aria-label="Hovedavdeling" className={cn(inputClass, "mt-2")} value={v.primary_department} onChange={(x) => set("primary_department", x.target.value)}>
              {v.departments.map((d) => <option key={d} value={d}>Hovedavdeling: {ctx.departments.find((x) => x.id === d)?.name}</option>)}
            </select>
          )}
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-ink">Funksjoner (kan jobbe som)</legend>
          <div className="flex flex-wrap gap-2">{ctx.roles.map((r) => <Chip key={r.id} on={v.roles.includes(r.id)} onClick={() => toggle("roles", r.id)}>{r.name}</Chip>)}</div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-ink">Grupper</legend>
          <div className="flex flex-wrap gap-2">{ctx.groups.map((g) => <Chip key={g.id} on={v.groups.includes(g.id)} onClick={() => toggle("groups", g.id)}>{g.name}</Chip>)}</div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-ink">Feriedager i år</legend>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm"><span className="mb-1 block text-muted">Rett på</span><input type="number" step="0.5" className={inputClass} value={v.vacation_days} onChange={(x) => set("vacation_days", Number(x.target.value))} /></label>
            <label className="text-sm"><span className="mb-1 block text-muted">Overført fra i fjor</span><input type="number" step="0.5" className={inputClass} value={v.carried_over_days} onChange={(x) => set("carried_over_days", Number(x.target.value))} /></label>
          </div>
        </fieldset>
        <div className="space-y-3 rounded-2xl bg-card-muted p-4">
          {!hasLogin && ctx.isAdmin && <Switch checked={v.give_login} onChange={(x) => set("give_login", x)} label="Gi innlogging som Ansatt" description="Medarbeideren logger inn med e-postadressen og ser egen plan. Krever e-post." />}
          <Switch checked={v.is_active} onChange={(x) => set("is_active", x)} label="Aktiv" description="Deaktiverte medarbeidere kan ikke settes opp på vakt, men historikken beholdes." />
        </div>
      </fieldset>
    </Sheet>
  );
}
