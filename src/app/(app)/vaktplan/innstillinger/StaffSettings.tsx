"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2, LocateFixed, MapPin, Plus, Trash2 } from "lucide-react";
import type { StaffContext } from "@/lib/data/staff";
import { formatKr, formatPhone, oreToInput, parseKr } from "@/lib/format";
import { PageHeader } from "@/components/shell/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { deleteRow, saveGeofence, savePaySettings, saveRow, saveStaffSettings, setDepartmentLeaders } from "../admin-actions";
import { getPosition } from "@/lib/geo";
import { Switch } from "@/components/ui/Switch";
import { TimeSelect } from "@/components/forms/TimeSelect";

const TABS = [
  ["generelt", "Generelt"],
  ["lonn", "Lønn"],
  ["stempling", "Stempling"],
  ["funksjoner", "Funksjoner"],
  ["vakttyper", "Vakttyper"],
  ["avtalemaler", "Avtalemaler"],
  ["avdelinger", "Avdelinger"],
  ["grupper", "Grupper"],
  ["aml", "Arbeidstid (AML)"],
] as const;

type WageRow = { id: string; name: string; kind: "base" | "supplement"; tripletex_code: string; tripletex_activity_id: string | null; staff_role_id: string | null; weekdays: number[]; from_time: string | null; to_time: string | null; rate_ore: number | null };
type Tpl = { id: string; name: string; staff_role_id: string | null; employment_type: "fixed" | "hourly"; position_pct: number; hourly_wage_ore: number };
const DAYS = ["Man", "Tir", "Ons", "Tor", "Fre", "Lør", "Søn"];

export function StaffSettings({ crumbs, tab, ctx, wageTypes, templates, leaders }: { crumbs: string[]; tab: string; ctx: StaffContext; wageTypes: WageRow[]; templates: Tpl[]; leaders: { user_id: string; phone: string; role: string; name?: string }[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, start] = useTransition();
  const s = ctx.settings;
  const [f, setF] = useState({
    budget: oreToInput(s.weekly_labor_budget_ore),
    pct: s.labor_pct_target_bp / 100,
    tips: s.tip_distribution,
    rounding: s.punch_rounding_minutes,
    threshold: s.break_threshold_minutes / 60,
    autoBreak: s.auto_break_minutes,
    maxDay: s.max_daily_minutes / 60,
    maxWeek: s.max_weekly_minutes / 60,
    restDay: s.min_daily_rest_minutes / 60,
    restWeek: s.min_weekly_rest_minutes / 60,
  });
  const ro = !ctx.isAdmin;
  const run = (fn: () => Promise<{ ok: boolean; message?: string }>) => start(async () => { const r = await fn(); toast(r.message ?? "", r.ok ? "ok" : "error"); router.refresh(); });
  const saveSettings = () =>
    run(() =>
      saveStaffSettings({
        weekly_labor_budget_ore: parseKr(f.budget) ?? 0,
        labor_pct_target_bp: Math.round(f.pct * 100),
        tip_distribution: f.tips,
        punch_rounding_minutes: f.rounding,
        break_threshold_minutes: Math.round(f.threshold * 60),
        auto_break_minutes: f.autoBreak,
        max_daily_minutes: Math.round(f.maxDay * 60),
        max_weekly_minutes: Math.round(f.maxWeek * 60),
        min_daily_rest_minutes: Math.round(f.restDay * 60),
        min_weekly_rest_minutes: Math.round(f.restWeek * 60),
      }),
    );
  const num = (label: string, value: number, onChange: (v: number) => void, suffix: string, step = 1) => (
    <label className="text-sm">
      <span className="mb-1 block font-medium text-ink">{label}</span>
      <div className="relative">
        <input type="number" step={step} min={0} className={cn(inputClass, "pr-14")} value={value} onChange={(e) => onChange(Number(e.target.value))} disabled={ro} />
        <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted">{suffix}</span>
      </div>
    </label>
  );
  const saveBtn = !ro && <Button variant="primary" className="mt-5" disabled={pending} onClick={saveSettings}>Lagre</Button>;

  return (
    <>
      <PageHeader crumbs={crumbs} />
      <div className="mx-auto w-full max-w-4xl space-y-4 p-4 sm:p-6 lg:p-8">
        <div role="tablist" className="flex flex-wrap gap-1 rounded-2xl border border-line bg-card p-1">
          {TABS.map(([k, l]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => router.replace(`${pathname}?fane=${k}`)} className={cn("h-9 rounded-xl px-3.5 text-sm", tab === k ? "bg-accent text-accent-text" : "text-muted hover:text-ink")}>{l}</button>
          ))}
        </div>
        {ro && <p className="text-sm text-muted">Bare brukere med full tilgang kan endre innstillingene.</p>}

        {tab === "generelt" && (
          <Card>
            <CardTitle>Bemanning</CardTitle>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <label className="text-sm"><span className="mb-1 block font-medium text-ink">Ukebudsjett lønn</span><div className="relative"><input className={cn(inputClass, "pr-10")} inputMode="decimal" value={f.budget} onChange={(e) => setF({ ...f, budget: e.target.value })} disabled={ro} /><span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted">kr</span></div></label>
              {num("Mål for lønnsprosent", f.pct, (v) => setF({ ...f, pct: v }), "%", 0.5)}
              <label className="text-sm"><span className="mb-1 block font-medium text-ink">Tips fordeles</span>
                <select className={inputClass} value={f.tips} onChange={(e) => setF({ ...f, tips: e.target.value as "hours" | "equal" })} disabled={ro}><option value="hours">Etter timer jobbet</option><option value="equal">Likt</option></select>
              </label>
            </div>
            {saveBtn}
          </Card>
        )}

        {tab === "lonn" && (
          <>
            <Card>
              <CardTitle>Pausetrekk</CardTitle>
              <p className="mt-1 text-sm text-muted">Brukes når timelister lages fra stemplinger.</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {num("Vakter lengre enn", f.threshold, (v) => setF({ ...f, threshold: v }), "timer", 0.5)}
                {num("trekkes ubetalt pause på", f.autoBreak, (v) => setF({ ...f, autoBreak: v }), "min", 5)}
              </div>
              {saveBtn}
            </Card>
            <WageTypes rows={wageTypes} ctx={ctx} ro={ro} run={run} pending={pending} />
            <PaySettings s={s} ro={ro} run={run} pending={pending} />
          </>
        )}

        {tab === "stempling" && (
          <Card>
            <CardTitle>Stempling</CardTitle>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="text-sm"><span className="mb-1 block font-medium text-ink">Avrunding</span>
                <select className={inputClass} value={f.rounding} onChange={(e) => setF({ ...f, rounding: Number(e.target.value) })} disabled={ro}>
                  {[0, 5, 15].map((m) => <option key={m} value={m}>{m ? `Til nærmeste ${m} min` : "Ingen avrunding"}</option>)}
                </select>
              </label>
            </div>
            <p className="mt-3 text-[13px] text-muted">Ansatte stempler inn og ut på Min side med én stor knapp. Stemplingen knyttes til dagens vakt automatisk.</p>
            {saveBtn}
          </Card>
        )}
        {tab === "stempling" && <GeofenceCard s={s} ro={ro} />}

        {tab === "aml" && (
          <Card>
            <CardTitle>Arbeidstid og hviletid</CardTitle>
            <p className="mt-1 text-sm text-muted">Vaktplanen varsler når en vakt bryter disse grensene (arbeidsmiljøloven kap. 10).</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {num("Maks arbeidstid per dag", f.maxDay, (v) => setF({ ...f, maxDay: v }), "timer", 0.5)}
              {num("Maks arbeidstid per uke", f.maxWeek, (v) => setF({ ...f, maxWeek: v }), "timer", 0.5)}
              {num("Minst døgnhvile", f.restDay, (v) => setF({ ...f, restDay: v }), "timer", 0.5)}
              {num("Minst ukehvile (sammenhengende)", f.restWeek, (v) => setF({ ...f, restWeek: v }), "timer", 1)}
            </div>
            {saveBtn}
          </Card>
        )}

        {tab === "vakttyper" && <ShiftTypes ctx={ctx} ro={ro} run={run} />}
        {(tab === "funksjoner" || tab === "roller") && (
          <SimpleList
            title="Funksjoner"
            hint="Kokk, Kasse, Sjåfør, Skiftleder – brukes på vakter og for hva den ansatte kan jobbe som."
            rows={ctx.roles.map((r) => ({ id: r.id, name: r.name, color: r.color, tripletex_wage_code: r.tripletex_wage_code ?? "" }))}
            fields={[{ key: "color", label: "Farge", type: "color" }, { key: "tripletex_wage_code", label: "Tripletex-lønnsart" }]}
            table="staff_roles"
            ro={ro}
            run={run}
          />
        )}
        {tab === "grupper" && <SimpleList title="Grupper" hint="F.eks. Produksjonsmedarbeider, Fast ansatt, Ekstrahjelp. Brukes for gruppering i vaktplanen." rows={ctx.groups.map((g) => ({ id: g.id, name: g.name }))} fields={[]} table="employee_groups" ro={ro} run={run} />}
        {tab === "avdelinger" && (
          <>
            <SimpleList title="Avdelinger" hint="Ledere planlegger og godkjenner timer bare for sine avdelinger." rows={ctx.departments.map((d) => ({ id: d.id, name: d.name, color: d.color }))} fields={[{ key: "color", label: "Farge", type: "color" }]} table="departments" ro={ro} run={run} />
            <Card>
              <CardTitle>Ledere per avdeling</CardTitle>
              <p className="mt-1 text-sm text-muted">Bare brukere med tilgangsnivå Leder eller Full tilgang kan velges.</p>
              <div className="mt-4 space-y-4">
                {ctx.departments.map((d) => {
                  const current = ctx.leaders.filter((l) => l.department_id === d.id).map((l) => l.user_id);
                  return (
                    <div key={d.id}>
                      <p className="mb-1.5 text-sm font-medium text-ink">{d.name}</p>
                      <div className="flex flex-wrap gap-2">
                        {leaders.map((l) => {
                          const on = current.includes(l.user_id);
                          return (
                            <button key={l.user_id} disabled={ro || pending} aria-pressed={on} onClick={() => run(() => setDepartmentLeaders(d.id, on ? current.filter((x) => x !== l.user_id) : [...current, l.user_id]))} className={cn("h-8 rounded-full border px-3 text-[13px]", on ? "border-accent bg-ok-bg text-ok-fg" : "border-line text-muted")}>
                              {l.name ?? (l.phone.includes("@") ? l.phone : formatPhone(l.phone))} · {l.role === "full" ? "Full tilgang" : "Leder"}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </>
        )}
        {tab === "avtalemaler" && <Templates rows={templates} ctx={ctx} ro={ro} run={run} />}
      </div>
    </>
  );
}

type Run = (fn: () => Promise<{ ok: boolean; message?: string }>) => void;

function SimpleList({ title, hint, rows, fields, table, ro, run }: { title: string; hint: string; rows: Record<string, string>[]; fields: { key: string; label: string; type?: string }[]; table: "staff_roles" | "employee_groups" | "departments"; ro: boolean; run: Run }) {
  const [draft, setDraft] = useState<Record<string, string>>({ name: "", color: "#1d6b4f" });
  const [edits, setEdits] = useState<Record<string, Record<string, string>>>({});
  const val = (r: Record<string, string>, k: string) => edits[r.id]?.[k] ?? r[k] ?? "";
  return (
    <Card>
      <CardTitle>{title}</CardTitle>
      <p className="mt-1 text-sm text-muted">{hint}</p>
      <ul className="mt-4 divide-y divide-line rounded-xl border border-line">
        {rows.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
            <input aria-label="Navn" className={cn(inputClass, "h-9 flex-1")} value={val(r, "name")} disabled={ro} onChange={(e) => setEdits({ ...edits, [r.id]: { ...edits[r.id], name: e.target.value } })} onBlur={() => edits[r.id] && run(() => saveRow(table, { id: r.id, ...edits[r.id] }))} />
            {fields.map((f) => (
              <input key={f.key} aria-label={f.label} title={f.label} type={f.type ?? "text"} placeholder={f.label} className={cn(inputClass, f.type === "color" ? "h-9 w-12 p-1" : "h-9 w-36")} value={val(r, f.key)} disabled={ro} onChange={(e) => setEdits({ ...edits, [r.id]: { ...edits[r.id], [f.key]: e.target.value } })} onBlur={() => edits[r.id] && run(() => saveRow(table, { id: r.id, ...edits[r.id] }))} />
            ))}
            {!ro && <button className="rounded-lg p-1.5 text-muted hover:text-crit-fg" onClick={() => run(() => deleteRow(table, r.id))} aria-label={`Slett ${r.name}`}><Trash2 className="size-4" /></button>}
          </li>
        ))}
      </ul>
      {!ro && (
        <div className="mt-3 flex flex-wrap gap-2">
          <input aria-label="Nytt navn" className={cn(inputClass, "h-9 flex-1")} placeholder="Nytt navn" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          {fields.map((f) => <input key={f.key} aria-label={f.label} type={f.type ?? "text"} placeholder={f.label} className={cn(inputClass, f.type === "color" ? "h-9 w-12 p-1" : "h-9 w-36")} value={draft[f.key] ?? ""} onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })} />)}
          <Button disabled={!draft.name.trim()} onClick={() => { const d = Object.fromEntries(Object.entries(draft).filter(([k]) => k === "name" || fields.some((f) => f.key === k))); run(() => saveRow(table, d)); setDraft({ name: "", color: "#1d6b4f" }); }}><Plus className="size-4" /> Legg til</Button>
        </div>
      )}
    </Card>
  );
}

function WageTypes({ rows, ctx, ro, run, pending }: { rows: WageRow[]; ctx: StaffContext; ro: boolean; run: Run; pending: boolean }) {
  const blank = { name: "", kind: "supplement" as "base" | "supplement", tripletex_code: "", tripletex_activity_id: "", staff_role_id: "", weekdays: [1, 2, 3, 4, 5, 6, 7], from_time: "", to_time: "", rate: "" };
  const [edit, setEdit] = useState<(typeof blank & { id?: string; kind: "base" | "supplement" }) | null>(null);
  const role = (id: string | null) => ctx.roles.find((r) => r.id === id)?.name ?? "Alle funksjoner";
  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <div>
          <CardTitle>Lønnsarter (Tripletex)</CardTitle>
          <p className="mt-1 text-sm text-muted">Grunnlønn og tillegg kobles til lønnsartnummer i Tripletex. Aktivitets-id trengs for «Send til Tripletex».</p>
        </div>
        <Badge tone={ctx.settings.tripletex_status === "connected" ? "ok" : "off"}>{ctx.settings.tripletex_status === "connected" ? "Tilkoblet" : "Ikke tilkoblet"}</Badge>
      </div>
      <ul className="mt-4 divide-y divide-line rounded-xl border border-line text-sm">
        {rows.map((w) => (
          <li key={w.id} className="flex flex-wrap items-center gap-2 px-3 py-2.5">
            <Badge tone={w.kind === "base" ? "ok" : "off"} dot={false}>{w.kind === "base" ? "Grunnlønn" : "Tillegg"}</Badge>
            <span className="font-medium text-ink">{w.name}</span>
            <span className="text-muted">nr. {w.tripletex_code}{w.tripletex_activity_id ? ` · aktivitet ${w.tripletex_activity_id}` : ""}</span>
            <span className="text-muted">· {role(w.staff_role_id)}{w.kind === "supplement" && ` · ${w.weekdays.map((d) => DAYS[d - 1]).join(", ")}${w.from_time ? ` ${w.from_time.slice(0, 5)}–${w.to_time?.slice(0, 5)}` : ""}`} · {w.rate_ore === null ? "timelønn" : `${formatKr(w.rate_ore)}/t`}</span>
            {!ro && (
              <span className="ml-auto flex gap-1">
                <Button variant="ghost" className="h-8 px-2 text-[13px]" onClick={() => setEdit({ ...blank, ...w, tripletex_activity_id: w.tripletex_activity_id ?? "", staff_role_id: w.staff_role_id ?? "", from_time: w.from_time?.slice(0, 5) ?? "", to_time: w.to_time?.slice(0, 5) ?? "", rate: w.rate_ore === null ? "" : oreToInput(w.rate_ore) })}>Endre</Button>
                <button className="rounded-lg p-1.5 text-muted hover:text-crit-fg" onClick={() => run(() => deleteRow("wage_types", w.id))} aria-label="Slett"><Trash2 className="size-4" /></button>
              </span>
            )}
          </li>
        ))}
      </ul>
      {!ro && <Button className="mt-3" onClick={() => setEdit(blank)}><Plus className="size-4" /> Ny lønnsart</Button>}
      {edit && (
        <div className="mt-4 space-y-3 rounded-2xl bg-card-muted p-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <input aria-label="Navn" className={inputClass} placeholder="Navn, f.eks. Kveldstillegg" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
            <select aria-label="Type" className={inputClass} value={edit.kind} onChange={(e) => setEdit({ ...edit, kind: e.target.value as "base" | "supplement" })}><option value="base">Grunnlønn</option><option value="supplement">Tillegg</option></select>
            <select aria-label="Funksjon" className={inputClass} value={edit.staff_role_id} onChange={(e) => setEdit({ ...edit, staff_role_id: e.target.value })}><option value="">Alle funksjoner</option>{ctx.roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
            <input aria-label="Tripletex-lønnsart" className={inputClass} placeholder="Lønnsartnr. i Tripletex" value={edit.tripletex_code} onChange={(e) => setEdit({ ...edit, tripletex_code: e.target.value })} />
            <input aria-label="Tripletex-aktivitet" className={inputClass} placeholder="Aktivitets-id (valgfritt)" value={edit.tripletex_activity_id} onChange={(e) => setEdit({ ...edit, tripletex_activity_id: e.target.value })} />
            <input aria-label="Sats" className={inputClass} placeholder={edit.kind === "base" ? "Tom = timelønn" : "Kr per time"} value={edit.rate} onChange={(e) => setEdit({ ...edit, rate: e.target.value })} />
          </div>
          {edit.kind === "supplement" && (
            <div className="flex flex-wrap items-center gap-2">
              {DAYS.map((d, i) => (
                <button key={d} type="button" aria-pressed={edit.weekdays.includes(i + 1)} onClick={() => setEdit({ ...edit, weekdays: edit.weekdays.includes(i + 1) ? edit.weekdays.filter((x) => x !== i + 1) : [...edit.weekdays, i + 1].sort() })} className={cn("h-8 w-11 rounded-lg border text-[13px]", edit.weekdays.includes(i + 1) ? "border-accent bg-ok-bg text-ok-fg" : "border-line text-muted")}>{d}</button>
              ))}
              <input aria-label="Fra" type="time" className={cn(inputClass, "h-8 w-28")} value={edit.from_time} onChange={(e) => setEdit({ ...edit, from_time: e.target.value })} />
              <span className="text-muted">–</span>
              <input aria-label="Til" type="time" className={cn(inputClass, "h-8 w-28")} value={edit.to_time} onChange={(e) => setEdit({ ...edit, to_time: e.target.value })} />
              <span className="text-[12px] text-muted">Tomt = hele dagen</span>
            </div>
          )}
          <div className="flex gap-2">
            <Button onClick={() => setEdit(null)}>Avbryt</Button>
            <Button
              variant="primary"
              disabled={pending || !edit.name.trim() || !edit.tripletex_code.trim()}
              onClick={() => {
                const rate = edit.rate.trim() ? parseKr(edit.rate) : null;
                run(() => saveRow("wage_types", { id: edit.id, name: edit.name, kind: edit.kind, tripletex_code: edit.tripletex_code.trim(), tripletex_activity_id: edit.tripletex_activity_id.trim() || null, staff_role_id: edit.staff_role_id || null, weekdays: edit.weekdays, from_time: edit.from_time || null, to_time: edit.to_time || null, rate_ore: rate }));
                setEdit(null);
              }}
            >
              Lagre lønnsart
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

function Templates({ rows, ctx, ro, run }: { rows: Tpl[]; ctx: StaffContext; ro: boolean; run: Run }) {
  const [d, setD] = useState({ name: "", staff_role_id: ctx.roles[0]?.id ?? "", employment_type: "hourly" as "fixed" | "hourly", position_pct: 0, wage: "" });
  return (
    <Card>
      <CardTitle>Avtalemaler</CardTitle>
      <p className="mt-1 text-sm text-muted">Standardavtaler med funksjon, stillingsprosent og timelønn.</p>
      <ul className="mt-4 divide-y divide-line rounded-xl border border-line text-sm">
        {rows.map((t) => (
          <li key={t.id} className="flex items-center gap-2 px-3 py-2.5">
            <span className="flex-1"><span className="font-medium text-ink">{t.name}</span> <span className="text-muted">· {ctx.roles.find((r) => r.id === t.staff_role_id)?.name} · {t.employment_type === "fixed" ? `Fast ${t.position_pct} %` : "Timelønnet"} · {formatKr(t.hourly_wage_ore)}/t</span></span>
            {!ro && <button className="rounded-lg p-1.5 text-muted hover:text-crit-fg" onClick={() => run(() => deleteRow("contract_templates", t.id))} aria-label="Slett"><Trash2 className="size-4" /></button>}
          </li>
        ))}
      </ul>
      {!ro && (
        <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto_auto_90px_110px_auto]">
          <input aria-label="Navn" className={cn(inputClass, "h-9")} placeholder="Navn" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
          <select aria-label="Funksjon" className={cn(inputClass, "h-9")} value={d.staff_role_id} onChange={(e) => setD({ ...d, staff_role_id: e.target.value })}>{ctx.roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
          <select aria-label="Type" className={cn(inputClass, "h-9")} value={d.employment_type} onChange={(e) => setD({ ...d, employment_type: e.target.value as "fixed" | "hourly" })}><option value="hourly">Timelønnet</option><option value="fixed">Fast</option></select>
          <input aria-label="Stillingsprosent" type="number" className={cn(inputClass, "h-9")} placeholder="%" value={d.position_pct} onChange={(e) => setD({ ...d, position_pct: Number(e.target.value) })} />
          <input aria-label="Timelønn" className={cn(inputClass, "h-9")} placeholder="kr/t" value={d.wage} onChange={(e) => setD({ ...d, wage: e.target.value })} />
          <Button disabled={!d.name.trim() || parseKr(d.wage) === null} onClick={() => { run(() => saveRow("contract_templates", { name: d.name, staff_role_id: d.staff_role_id || null, employment_type: d.employment_type, position_pct: d.position_pct, hourly_wage_ore: parseKr(d.wage) })); setD({ ...d, name: "", wage: "" }); }}><Plus className="size-4" /></Button>
        </div>
      )}
    </Card>
  );
}

function GeofenceCard({ s, ro }: { s: StaffContext["settings"]; ro: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [locating, setLocating] = useState(false);
  const [g, setG] = useState({
    enabled: s.punch_geofence_enabled,
    lat: s.punch_lat === null ? "" : String(s.punch_lat),
    lng: s.punch_lng === null ? "" : String(s.punch_lng),
    radius: s.punch_radius_m,
  });
  const num = (v: string) => (v.trim() === "" ? null : Number(v.trim().replace(",", ".")));
  const lat = num(g.lat);
  const lng = num(g.lng);

  async function useMine() {
    setLocating(true);
    const p = await getPosition(15000);
    setLocating(false);
    if ("error" in p) return toast(p.error === "denied" ? "Du må tillate posisjon i nettleseren." : "Fant ikke posisjonen. Prøv igjen, gjerne nær et vindu.", "error");
    setG({ ...g, lat: p.lat.toFixed(6), lng: p.lng.toFixed(6) });
    toast(`Posisjonen er hentet (nøyaktighet ca. ${Math.round(p.accuracy)} m). Husk å lagre.`);
  }

  return (
    <Card>
      <CardTitle className="flex items-center gap-2"><MapPin className="size-4 text-muted" /> Stempling med posisjon</CardTitle>
      <p className="mt-1 text-sm text-muted">
        Når dette er på, sjekker appen avstanden til butikken når noen stempler inn og ut. Stemplingen lagres uansett, men merkes «utenfor området» eller «uten posisjon» hos lederen. Bare avstand og nøyaktighet lagres – ikke den ansattes koordinater.
      </p>
      <div className="mt-4 rounded-2xl bg-card-muted p-4">
        <Switch checked={g.enabled} onChange={(x) => setG({ ...g, enabled: x })} disabled={ro || pending} label="Sjekk posisjon ved stempling" />
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">Breddegrad</span>
          <input className={cn(inputClass, "tabular", g.lat && (lat === null || Number.isNaN(lat)) && "border-crit-fg")} inputMode="decimal" value={g.lat} onChange={(e) => setG({ ...g, lat: e.target.value })} disabled={ro} placeholder="59.913900" />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">Lengdegrad</span>
          <input className={cn(inputClass, "tabular", g.lng && (lng === null || Number.isNaN(lng)) && "border-crit-fg")} inputMode="decimal" value={g.lng} onChange={(e) => setG({ ...g, lng: e.target.value })} disabled={ro} placeholder="10.752200" />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">Radius</span>
          <div className="relative">
            <input type="number" min={25} max={5000} step={25} className={cn(inputClass, "pr-10")} value={g.radius} onChange={(e) => setG({ ...g, radius: Number(e.target.value) })} disabled={ro} />
            <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted">m</span>
          </div>
        </label>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {!ro && (
          <Button onClick={useMine} disabled={locating}>
            {locating ? <Loader2 className="size-4 animate-spin" /> : <LocateFixed className="size-4" />} Bruk min posisjon
          </Button>
        )}
        {lat !== null && lng !== null && !Number.isNaN(lat) && !Number.isNaN(lng) && (
          <a href={`https://www.google.com/maps?q=${lat},${lng}`} target="_blank" rel="noopener noreferrer" className="text-sm text-accent hover:underline">
            Vis i kart
          </a>
        )}
      </div>
      <p className="mt-2 text-[12px] text-muted">Tips: trykk «Bruk min posisjon» mens du står i butikken. GPS innendørs kan bomme med 20–100 m, så 150 m er et trygt utgangspunkt.</p>
      {!ro && (
        <Button
          variant="primary"
          className="mt-5"
          disabled={pending}
          onClick={() =>
            start(async () => {
              if ((lat !== null && Number.isNaN(lat)) || (lng !== null && Number.isNaN(lng))) return toast("Ugyldige koordinater.", "error");
              const r = await saveGeofence({ enabled: g.enabled, lat, lng, radius: g.radius });
              toast(r.message ?? "", r.ok ? "ok" : "error");
              if (r.ok) router.refresh();
            })
          }
        >
          Lagre
        </Button>
      )}
    </Card>
  );
}

/** Vakttyper: faste vakter (navn, tid, pause, funksjon) som fyller ut en vakt med ett trykk. */
function ShiftTypes({ ctx, ro, run }: { ctx: StaffContext; ro: boolean; run: Run }) {
  const blank = { name: "", start: "10:00", end: "16:00", break_minutes: 30, staff_role_id: "" };
  const [edit, setEdit] = useState<(typeof blank & { id?: string }) | null>(null);
  const role = (id: string | null) => ctx.roles.find((r) => r.id === id)?.name;
  const save = () => {
    if (!edit) return;
    run(() =>
      saveRow("shift_templates", {
        ...(edit.id ? { id: edit.id } : {}),
        name: edit.name.trim(),
        starts_time: edit.start,
        ends_time: edit.end,
        break_minutes: edit.break_minutes,
        staff_role_id: edit.staff_role_id || null,
      }),
    );
    setEdit(null);
  };
  return (
    <Card>
      <CardTitle>Vakttyper</CardTitle>
      <p className="mt-1 text-sm text-muted">Faste vakter, f.eks. «Åpning 08–16» og «Kveld 15–21». Velg vakttype når du legger inn en vakt, så fylles tid, pause og funksjon ut.</p>
      {ctx.shiftTypes.length > 0 && (
        <ul className="mt-4 divide-y divide-line rounded-xl border border-line text-sm">
          {ctx.shiftTypes.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center gap-2 px-3 py-2.5">
              <span className="font-medium text-ink">{t.name}</span>
              <span className="text-muted tabular">
                {t.start}–{t.end} · {t.break_minutes} min pause{role(t.staff_role_id) ? ` · ${role(t.staff_role_id)}` : ""}
              </span>
              {!ro && (
                <span className="ml-auto flex gap-1">
                  <Button variant="ghost" className="h-8 px-2 text-[13px]" onClick={() => setEdit({ id: t.id, name: t.name, start: t.start, end: t.end, break_minutes: t.break_minutes, staff_role_id: t.staff_role_id ?? "" })}>Endre</Button>
                  <button className="rounded-lg p-1.5 text-muted hover:text-crit-fg" onClick={() => run(() => deleteRow("shift_templates", t.id))} aria-label={`Slett ${t.name}`}><Trash2 className="size-4" /></button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {!ro && !edit && <Button className="mt-3" onClick={() => setEdit(blank)}><Plus className="size-4" /> Ny vakttype</Button>}
      {edit && (
        <div className="mt-4 space-y-3 rounded-2xl bg-card-muted p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">
              <span className="mb-1 block font-medium text-ink">Navn</span>
              <input className={inputClass} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder="F.eks. Åpning" autoFocus />
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium text-ink">Funksjon</span>
              <select className={inputClass} value={edit.staff_role_id} onChange={(e) => setEdit({ ...edit, staff_role_id: e.target.value })}>
                <option value="">Ingen (behold det som er valgt)</option>
                {ctx.roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </label>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <TimeSelect value={edit.start} onChange={(x) => setEdit({ ...edit, start: x })} label="Start" />
            <TimeSelect value={edit.end} onChange={(x) => setEdit({ ...edit, end: x })} label="Slutt" />
            <label className="text-sm">
              <span className="mb-1 block font-medium text-ink">Pause</span>
              <select className={cn(inputClass, "w-24")} value={edit.break_minutes} onChange={(e) => setEdit({ ...edit, break_minutes: Number(e.target.value) })}>
                {[0, 15, 30, 45, 60].map((m) => <option key={m} value={m}>{m} min</option>)}
              </select>
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <Button onClick={() => setEdit(null)}>Avbryt</Button>
            <Button variant="primary" disabled={!edit.name.trim() || edit.start === edit.end} onClick={save}>Lagre</Button>
          </div>
        </div>
      )}
    </Card>
  );
}

/** Helligdager og sykdom: lønnsartnummer og regler. Beregningen ligger i lib/pay-extras.ts. */
function PaySettings({ s, ro, run, pending }: { s: StaffContext["settings"]; ro: boolean; run: Run; pending: boolean }) {
  const [v, setV] = useState({
    holiday_wage_code: s.holiday_wage_code, holiday_pct: s.holiday_pct_bp / 100, holiday_off_wage_code: s.holiday_off_wage_code,
    sick_wage_code: s.sick_wage_code, child_sick_wage_code: s.child_sick_wage_code,
    sick_employer_days: s.sick_employer_days, child_sick_employer_days: s.child_sick_employer_days,
    egenmelding_max_days: s.egenmelding_max_days, egenmelding_max_times: s.egenmelding_max_times, g: s.grunnbelop_ore / 100,
  });
  const text = (label: string, k: "holiday_wage_code" | "holiday_off_wage_code" | "sick_wage_code" | "child_sick_wage_code", help: string) => (
    <label className="text-sm">
      <span className="mb-1 block font-medium text-ink">{label}</span>
      <input className={inputClass} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} disabled={ro} placeholder="Lønnsartnummer" />
      <span className="mt-1 block text-[12px] text-muted">{help}</span>
    </label>
  );
  const n = (label: string, k: "holiday_pct" | "sick_employer_days" | "child_sick_employer_days" | "egenmelding_max_days" | "egenmelding_max_times" | "g", suffix: string, help?: string) => (
    <label className="text-sm">
      <span className="mb-1 block font-medium text-ink">{label}</span>
      <div className="relative">
        <input type="number" min={0} className={cn(inputClass, "pr-14")} value={v[k]} onChange={(e) => setV({ ...v, [k]: Number(e.target.value) })} disabled={ro} />
        <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted">{suffix}</span>
      </div>
      {help && <span className="mt-1 block text-[12px] text-muted">{help}</span>}
    </label>
  );
  return (
    <Card>
      <CardTitle>Helligdager og sykdom</CardTitle>
      <p className="mt-1 text-sm text-muted">
        Gjelder timelønnede. Forslag til fri med lønn, sykepenger og sykt barn beregnes automatisk og må godkjennes under Timelister → Lønn før eksport.
        Reglene er lagt inn etter folketrygdloven kap. 8 og 9 og bør bekreftes av regnskapsfører.
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {text("Helligdagstillegg", "holiday_wage_code", "For timer jobbet på rød dag (2004).")}
        {n("Tillegg på rød dag", "holiday_pct", "%", "Prosent av timelønnen.")}
        {text("Fri med lønn på rød dag", "holiday_off_wage_code", "Rød dag den ansatte ellers ville jobbet (2013).")}
        {text("Sykepenger (arbeidsgiverperioden)", "sick_wage_code", "Fås av regnskapsfører. Uten nummer stopper eksporten når det finnes sykepenger.")}
        {text("Sykt barn (omsorgspenger)", "child_sick_wage_code", "Fås av regnskapsfører.")}
        {n("Arbeidsgiverperiode", "sick_employer_days", "dager", "Kalenderdager arbeidsgiver betaler. Deretter betaler NAV direkte.")}
        {n("Sykt barn betalt av arbeidsgiver", "child_sick_employer_days", "dager", "Per ansatt per kalenderår.")}
        {n("Egenmelding, maks dager", "egenmelding_max_days", "dager", "Per gang. Lengre fravær krever sykmelding.")}
        {n("Egenmelding, maks ganger", "egenmelding_max_times", "ganger", "Per 12 måneder.")}
        {n("Grunnbeløpet (G)", "g", "kr", "Brukes til kravet om minst ½ G i årsinntekt. Oppdateres hvert år 1. mai.")}
      </div>
      {!ro && (
        <Button variant="primary" className="mt-5" disabled={pending}
          onClick={() => run(() => savePaySettings({
            holiday_wage_code: v.holiday_wage_code, holiday_pct_bp: Math.round(v.holiday_pct * 100), holiday_off_wage_code: v.holiday_off_wage_code,
            sick_wage_code: v.sick_wage_code, child_sick_wage_code: v.child_sick_wage_code,
            sick_employer_days: v.sick_employer_days, child_sick_employer_days: v.child_sick_employer_days,
            egenmelding_max_days: v.egenmelding_max_days, egenmelding_max_times: v.egenmelding_max_times, grunnbelop_ore: Math.round(v.g * 100),
          }))}>Lagre</Button>
      )}
    </Card>
  );
}
