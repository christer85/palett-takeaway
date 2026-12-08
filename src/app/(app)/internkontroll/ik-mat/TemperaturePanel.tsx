"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Loader2, Pencil, Plus, QrCode, Settings2, Trash2 } from "lucide-react";
import { ikDate } from "@/lib/ik";
import { osloDateString } from "@/lib/format";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonClass } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { Sheet } from "@/components/ui/Sheet";
import { Switch } from "@/components/ui/Switch";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { WhoPicker, whoName, type Staff } from "@/components/ik/WhoPicker";
import { archiveSetup, logTemperature, removeLog, saveUnit } from "./actions";
import { KIND, c, parseTemp, type TempLog, type Unit, type UnitKind } from "./types";

const time = (iso: string) => new Intl.DateTimeFormat("nb-NO", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Europe/Oslo" }).format(new Date(iso));
/** På kjøkkenets felles innlogging nullstilles «Utført av» etter 10 minutter uten registrering. */
const KITCHEN_IDLE_MS = 10 * 60_000;

/** Alle aktive enheter på én skjerm. Hver måling lagres med en gang. */
export function TemperaturePanel({ isManager, isKitchen, staff, myEmployeeId, units, logs, names, openUnit }: {
  isManager: boolean; isKitchen: boolean; staff: Staff[]; myEmployeeId: string | null; units: Unit[]; logs: TempLog[]; names: Record<string, string>; openUnit: string | null;
}) {
  const router = useRouter();
  const active = units.filter((u) => u.is_active);
  const [who, setWho] = useState(isKitchen ? "" : myEmployeeId ?? "");
  const [lastUse, setLastUse] = useState(0);
  const [setup, setSetup] = useState(false);
  const [filter, setFilter] = useState("");
  const [, start] = useTransition();
  const today = osloDateString();
  const focusId = active.find((u) => u.id === openUnit || u.qr_token === openUnit)?.id ?? null;

  // Kjøkken: ny person må velge navn igjen etter en pause
  useEffect(() => {
    if (!isKitchen || !who) return;
    const t = setTimeout(() => setWho(""), Math.max(0, KITCHEN_IDLE_MS - (Date.now() - lastUse)));
    return () => clearTimeout(t);
  }, [isKitchen, who, lastUse]);

  const latest = useMemo(() => {
    const m = new Map<string, TempLog>();
    for (const l of logs) if (osloDateString(new Date(l.measured_at)) === today && !m.has(l.unit_id)) m.set(l.unit_id, l);
    return m;
  }, [logs, today]);
  const done = active.filter((u) => latest.has(u.id)).length;
  const unitName = (id: string) => units.find((u) => u.id === id)?.name ?? "–";
  const history = logs.filter((l) => !filter || l.unit_id === filter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm text-muted">
          {active.length === 0 ? "Ingen enheter satt opp." : done === active.length ? "Alle enheter er målt i dag." : `${done} av ${active.length} enheter er målt i dag.`}
        </p>
        {isManager && (
          <div className="ml-auto flex gap-2">
            <Link href="/internkontroll/ik-mat/qr" className={buttonClass("secondary")}><QrCode className="size-4" /> QR-koder</Link>
            <Button onClick={() => setSetup(true)}><Settings2 className="size-4" /> Enheter</Button>
          </div>
        )}
      </div>

      {active.length === 0 ? (
        <Card className="p-0"><EmptyState icon={AlertTriangle} title="Ingen kjøl eller frys" text="En leder må legge til enhetene først." /></Card>
      ) : (
        <Card className="p-0">
          {(isKitchen || staff.length > 0) && (
            <div className="border-b border-line p-4">
              <WhoPicker staff={staff} value={who} onChange={(v) => { setWho(v); setLastUse(Date.now()); }} required={isKitchen} id="temp-who" className="max-w-sm" />
            </div>
          )}
          <ul className="divide-y divide-line">
            {active.map((u) => (
              <UnitRow key={u.id} unit={u} last={latest.get(u.id) ?? null} who={who} needWho={isKitchen && !who} autoFocus={u.id === focusId}
                lastBy={(l) => whoName(l.performed_by, l.created_by, staff, names)}
                onSaved={() => { setLastUse(Date.now()); router.refresh(); }} />
            ))}
          </ul>
        </Card>
      )}

      <Card className="p-0">
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
          <CardTitle>Siste 14 dager</CardTitle>
          <select aria-label="Enhet" className={cn(inputClass.replace("w-full", "w-auto"), "ml-auto h-9 text-[13px]")} value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">Alle enheter</option>
            {units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        </div>
        {history.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted">Ingen målinger.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead className="text-left text-muted">
                <tr><th className="px-4 py-2 font-medium">Tid</th><th className="px-4 py-2 font-medium">Enhet</th><th className="px-4 py-2 text-right font-medium">°C</th><th className="hidden px-4 py-2 font-medium sm:table-cell">Utført av</th><th className="px-4 py-2 font-medium">Merknad</th>{isManager && <th className="w-10" />}</tr>
              </thead>
              <tbody className="divide-y divide-line">
                {history.slice(0, 200).map((l) => {
                  const u = units.find((x) => x.id === l.unit_id);
                  const bad = u && (l.value_c < u.min_c || l.value_c > u.max_c);
                  return (
                    <tr key={l.id}>
                      <td className="px-4 py-2 whitespace-nowrap tabular-nums">{ikDate(l.measured_at)} {time(l.measured_at)}</td>
                      <td className="px-4 py-2">{unitName(l.unit_id)}</td>
                      <td className={cn("px-4 py-2 text-right font-medium tabular-nums", bad && "text-crit-fg")}>{c(l.value_c)}</td>
                      <td className="hidden px-4 py-2 text-muted sm:table-cell">{whoName(l.performed_by, l.created_by, staff, names)}</td>
                      <td className="px-4 py-2 text-muted">
                        {l.deviation_id && <Link href={`/internkontroll/avvik?id=${l.deviation_id}`} className="mr-2 text-crit-fg underline underline-offset-2">Avvik</Link>}
                        {l.comment}
                      </td>
                      {isManager && (
                        <td className="px-2">
                          <button aria-label="Fjern måling" className="rounded p-1 text-muted hover:text-crit-fg"
                            onClick={() => start(async () => { const r = await removeLog("ik_temperature_logs", l.id); toast(r.message, r.ok ? "ok" : "error"); if (r.ok) router.refresh(); })}>
                            <Trash2 className="size-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {setup && <UnitsSheet units={units} onClose={() => setSetup(false)} />}
    </div>
  );
}

/** Én enhet: siste måling i dag, felt for ny måling. Lagres med Enter eller «Lagre». */
function UnitRow({ unit, last, who, needWho, autoFocus, lastBy, onSaved }: {
  unit: Unit; last: TempLog | null; who: string; needWho: boolean; autoFocus: boolean; lastBy: (l: TempLog) => string; onSaved: () => void;
}) {
  const [value, setValue] = useState("");
  const [comment, setComment] = useState("");
  const [pending, start] = useTransition();
  const ref = useRef<HTMLInputElement>(null);
  const v = parseTemp(value);
  const outside = v !== null && (v < unit.min_c || v > unit.max_c);
  const lastBad = last && (last.value_c < unit.min_c || last.value_c > unit.max_c);

  useEffect(() => {
    if (autoFocus) {
      ref.current?.focus();
      ref.current?.scrollIntoView({ block: "center" });
    }
  }, [autoFocus]);

  function save(e?: React.FormEvent) {
    e?.preventDefault();
    if (needWho) return toast("Velg navnet ditt under «Utført av» først.", "error");
    if (v === null) return toast("Skriv inn temperaturen.", "error");
    start(async () => {
      const r = await logTemperature(unit.id, v, comment, who || null);
      toast(r.message, r.ok && !r.deviationId ? "ok" : "error");
      if (r.ok) {
        setValue("");
        setComment("");
        onSaved();
      }
    });
  }

  return (
    <li className={cn("px-4 py-3", outside && "bg-crit-bg/40")}>
      <form onSubmit={save} className="flex flex-wrap items-center gap-3">
        <div className="min-w-40 flex-1">
          <p className="flex items-center gap-2 font-semibold">
            {unit.name}
            {lastBad ? <Badge tone="crit">Utenfor</Badge> : last ? <Badge tone="ok"><CheckCircle2 className="size-3" /> Målt</Badge> : <Badge tone="warn">Ikke målt i dag</Badge>}
          </p>
          <p className="text-[12px] text-muted">
            {KIND[unit.kind]} · {c(unit.min_c)} til {c(unit.max_c)} °C{unit.placement && ` · ${unit.placement}`}
            {last && <> · sist <span className={cn("font-medium", lastBad ? "text-crit-fg" : "text-ink")}>{c(last.value_c)} °C</span> kl. {time(last.measured_at)}, {lastBy(last)}</>}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {(unit.kind === "frys" || unit.min_c < 0) && (
            <button type="button" className="h-11 rounded-xl border border-line px-3 text-sm text-muted hover:text-ink" aria-label="Bytt fortegn" onClick={() => setValue((s) => (s.startsWith("-") ? s.slice(1) : `-${s}`))}>±</button>
          )}
          <div className="relative w-28">
            <input ref={ref} aria-label={`Temperatur ${unit.name}`} inputMode="decimal" enterKeyHint="done"
              className={cn(inputClass, "h-11 pr-9 text-right text-lg font-semibold tabular-nums", outside && "border-crit-fg text-crit-fg")}
              value={value} onChange={(e) => setValue(e.target.value.replace(/[^0-9,.\-−]/g, ""))} placeholder="°C" />
            <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted">°C</span>
          </div>
          <Button type="submit" variant="primary" className="h-11 px-4" disabled={pending || v === null}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : "Lagre"}
          </Button>
        </div>
        {outside && (
          <div className="basis-full">
            <p className="flex items-start gap-2 text-[13px] text-crit-fg">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" /> Utenfor grensen. Det opprettes et avvik automatisk. Skriv hva du har gjort, f.eks. flyttet varer.
            </p>
            <input aria-label="Kommentar" className={cn(inputClass, "mt-2")} value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} placeholder="Kommentar" />
          </div>
        )}
      </form>
    </li>
  );
}

function UnitsSheet({ units, onClose }: { units: Unit[]; onClose: () => void }) {
  const [edit, setEdit] = useState<Unit | "new" | null>(null);
  return (
    <Sheet open onClose={onClose} title="Kjøl, frys og varmholding" subtitle="Grensene styrer når det lages avvik automatisk.">
      {edit ? (
        <UnitForm unit={edit === "new" ? null : edit} onDone={() => setEdit(null)} />
      ) : (
        <div className="space-y-3">
          <ul className="divide-y divide-line rounded-2xl border border-line">
            {units.map((u) => (
              <li key={u.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className={cn("text-sm font-medium", !u.is_active && "text-muted line-through")}>{u.name}</p>
                  <p className="text-[12px] text-muted">{KIND[u.kind]} · {c(u.min_c)} til {c(u.max_c)} °C{u.placement && ` · ${u.placement}`}</p>
                </div>
                <Button variant="ghost" className="px-2" aria-label={`Rediger ${u.name}`} onClick={() => setEdit(u)}><Pencil className="size-4" /></Button>
              </li>
            ))}
          </ul>
          <Button onClick={() => setEdit("new")}><Plus className="size-4" /> Ny enhet</Button>
          <Link href="/internkontroll/ik-mat/qr" className="inline-flex items-center gap-1.5 text-[13px] text-accent hover:underline"><QrCode className="size-4" /> Skriv ut QR-koder til dørene</Link>
        </div>
      )}
    </Sheet>
  );
}

const DEFAULTS: Record<UnitKind, [number, number]> = { kjol: [0, 4], frys: [-25, -18], varmholding: [60, 95] };

function UnitForm({ unit, onDone }: { unit: Unit | null; onDone: () => void }) {
  const router = useRouter();
  const [name, setName] = useState(unit?.name ?? "");
  const [kind, setKind] = useState<UnitKind>(unit?.kind ?? "kjol");
  const [min, setMin] = useState(c(unit?.min_c ?? 0));
  const [max, setMax] = useState(c(unit?.max_c ?? 4));
  const [placement, setPlacement] = useState(unit?.placement ?? "");
  const [active, setActive] = useState(unit?.is_active ?? true);
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  const label = "mb-1.5 block text-sm font-medium";

  const save = () =>
    start(async () => {
      const lo = parseTemp(min), hi = parseTemp(max);
      if (lo === null || hi === null) return toast("Fyll inn grensene.", "error");
      const r = await saveUnit({ id: unit?.id, name, kind, min_c: lo, max_c: hi, placement, is_active: active });
      toast(r.message, r.ok ? "ok" : "error");
      if (r.ok) { router.refresh(); onDone(); }
    });

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="u-name" className={label}>Navn</label>
        <input id="u-name" className={inputClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={100} placeholder="F.eks. Kjøl 3" />
      </div>
      <div>
        <span className={label}>Type</span>
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-card-muted p-1">
          {(Object.keys(KIND) as UnitKind[]).map((k) => (
            <button type="button" key={k} aria-pressed={kind === k}
              onClick={() => { setKind(k); if (!unit) { setMin(c(DEFAULTS[k][0])); setMax(c(DEFAULTS[k][1])); } }}
              className={cn("rounded-lg py-1.5 text-sm font-medium", kind === k ? "bg-card shadow-sm" : "text-muted")}>{KIND[k]}</button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="u-min" className={label}>Minimum °C</label>
          <input id="u-min" inputMode="decimal" className={inputClass} value={min} onChange={(e) => setMin(e.target.value)} />
        </div>
        <div>
          <label htmlFor="u-max" className={label}>Maksimum °C</label>
          <input id="u-max" inputMode="decimal" className={inputClass} value={max} onChange={(e) => setMax(e.target.value)} />
        </div>
      </div>
      <div>
        <label htmlFor="u-place" className={label}>Plassering</label>
        <input id="u-place" className={inputClass} value={placement} onChange={(e) => setPlacement(e.target.value)} maxLength={200} />
      </div>
      <Switch checked={active} onChange={setActive} label="I bruk" description="Enheter som ikke er i bruk, skal ikke måles." />
      <div className="flex items-center gap-2">
        {unit && <Button variant="ghost" className="text-crit-fg" onClick={() => setConfirm(true)}><Trash2 className="size-4" /> Fjern</Button>}
        <Button className="ml-auto" onClick={onDone}>Tilbake</Button>
        <Button variant="primary" onClick={save} disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />} Lagre</Button>
      </div>
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Fjerne enheten?">
        <p className="text-sm text-muted">Enheten fjernes fra lista. Målingene beholdes i arkivet.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={() => setConfirm(false)}>Avbryt</Button>
          <Button variant="primary" className="bg-crit-fg hover:bg-crit-fg/90" disabled={pending}
            onClick={() => start(async () => { const r = await archiveSetup("ik_cold_units", unit!.id); toast(r.message, r.ok ? "ok" : "error"); if (r.ok) { router.refresh(); setConfirm(false); onDone(); } })}>Fjern</Button>
        </div>
      </Modal>
    </div>
  );
}
