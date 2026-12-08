"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, PackageCheck, Plus, Trash2, XCircle } from "lucide-react";
import { ikDateTime } from "@/lib/ik";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Sheet } from "@/components/ui/Sheet";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { WhoPicker, whoName, type Staff } from "@/components/ik/WhoPicker";
import { logGoodsReceipt, removeLog } from "./actions";
import { c, parseTemp, type Receipt } from "./types";

type Supplier = { id: string; name: string };

export function ReceiptsPanel({ isManager, isKitchen, staff, myEmployeeId, receipts, suppliers, names }: {
  isManager: boolean; isKitchen: boolean; staff: Staff[]; myEmployeeId: string | null; receipts: Receipt[]; suppliers: Supplier[]; names: Record<string, string>;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [, start] = useTransition();

  return (
    <div className="space-y-4">
      <div className="flex items-center">
        <p className="text-sm text-muted">Kontroller varene når de kommer: temperatur, emballasje, holdbarhet og merking.</p>
        <Button variant="primary" className="ml-auto hidden sm:inline-flex" onClick={() => setOpen(true)}><Plus className="size-4" /> Registrer varemottak</Button>
      </div>

      {receipts.length === 0 ? (
        <Card className="p-0"><EmptyState icon={PackageCheck} title="Ingen varemottak siste 30 dager" text="Registrer neste levering når den kommer." /></Card>
      ) : (
        <Card className="p-0">
          <ul className="divide-y divide-line">
            {receipts.map((r) => {
              const ok = r.accepted && r.packaging_ok && r.dates_ok && r.labelling_ok;
              return (
                <li key={r.id} className="flex items-start gap-3 px-4 py-3">
                  {ok ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-ok-fg" /> : <XCircle className="mt-0.5 size-5 shrink-0 text-crit-fg" />}
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{r.supplier}</span>
                      {!r.accepted ? <Badge tone="crit">Avvist</Badge> : !ok ? <Badge tone="warn">Med anmerkning</Badge> : null}
                      {r.temperature_c !== null && <span className="text-muted tabular-nums">{c(r.temperature_c)} °C</span>}
                    </p>
                    {r.items && <p className="text-muted">{r.items}</p>}
                    <p className="mt-0.5 text-[12px] text-muted">
                      {ikDateTime(r.received_at)} · {whoName(r.performed_by, r.created_by, staff, names)}
                      {!r.packaging_ok && " · emballasje"}{!r.dates_ok && " · holdbarhet"}{!r.labelling_ok && " · merking"}
                    </p>
                    {r.comment && <p className="mt-1 text-[13px]">«{r.comment}»</p>}
                    {r.deviation_id && <Link href={`/internkontroll/avvik?id=${r.deviation_id}`} className="mt-1 inline-block text-[13px] text-crit-fg underline underline-offset-2">Se avvik</Link>}
                  </div>
                  {isManager && (
                    <button aria-label="Fjern registrering" className="rounded p-1 text-muted hover:text-crit-fg"
                      onClick={() => start(async () => { const x = await removeLog("ik_goods_receipts", r.id); toast(x.message, x.ok ? "ok" : "error"); if (x.ok) router.refresh(); })}>
                      <Trash2 className="size-3.5" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <button onClick={() => setOpen(true)}
        className="fixed right-4 bottom-4 z-30 flex h-14 items-center gap-2 rounded-full bg-accent px-6 text-[15px] font-semibold text-accent-text shadow-lg sm:hidden">
        <Plus className="size-5" /> Varemottak
      </button>

      {open && <ReceiptSheet suppliers={suppliers} staff={staff} isKitchen={isKitchen} myEmployeeId={myEmployeeId} onClose={() => setOpen(false)} />}
    </div>
  );
}

/** Kontrollpunkt uten forhåndsvalg: må besvares med OK eller Ikke OK. */
function Check({ label, value, onChange }: { label: string; value: boolean | null; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <span className={cn("text-sm", value === null && "font-medium")}>{label}</span>
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-card-muted p-1">
        <button type="button" aria-pressed={value === true} onClick={() => onChange(true)} className={cn("rounded-lg px-4 py-1.5 text-sm font-medium", value === true ? "bg-ok-bg text-ok-fg" : "text-muted")}>OK</button>
        <button type="button" aria-pressed={value === false} onClick={() => onChange(false)} className={cn("rounded-lg px-4 py-1.5 text-sm font-medium", value === false ? "bg-crit-bg text-crit-fg" : "text-muted")}>Ikke OK</button>
      </div>
    </div>
  );
}

const OTHER = "annen";

function ReceiptSheet({ suppliers, staff, isKitchen, myEmployeeId, onClose }: { suppliers: Supplier[]; staff: Staff[]; isKitchen: boolean; myEmployeeId: string | null; onClose: () => void }) {
  const router = useRouter();
  const [supplierId, setSupplierId] = useState(suppliers.length ? "" : OTHER);
  const [other, setOther] = useState("");
  const [items, setItems] = useState("");
  const [temp, setTemp] = useState("");
  const [packaging, setPackaging] = useState<boolean | null>(null);
  const [dates, setDates] = useState<boolean | null>(null);
  const [labelling, setLabelling] = useState<boolean | null>(null);
  const [accepted, setAccepted] = useState<boolean | null>(null);
  const [comment, setComment] = useState("");
  const [who, setWho] = useState(isKitchen ? "" : myEmployeeId ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const unanswered = [packaging, dates, labelling, accepted].some((x) => x === null);
  const anyIssue = packaging === false || dates === false || labelling === false || accepted === false;
  const label = "mb-1.5 block text-sm font-medium";

  function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!supplierId) return setError("Velg leverandør.");
    if (supplierId === OTHER && !other.trim()) return setError("Skriv navnet på leverandøren.");
    if (unanswered) return setError("Svar på alle kontrollpunktene, eller trykk «Alt OK» etter at du har kontrollert varene.");
    if (isKitchen && !who) return setError("Velg navnet ditt under «Utført av».");
    start(async () => {
      const r = await logGoodsReceipt({
        supplier_id: supplierId === OTHER ? null : supplierId,
        supplier: supplierId === OTHER ? other : "",
        performed_by: who || null,
        items, temperature_c: parseTemp(temp),
        packaging_ok: packaging!, dates_ok: dates!, labelling_ok: labelling!, accepted: accepted!, comment,
      });
      if (!r.ok) return setError(r.message);
      toast(r.message, r.deviationId ? "error" : "ok");
      router.refresh();
      onClose();
    });
  }

  return (
    <Sheet open onClose={onClose} title="Varemottak"
      footer={<>
        <Button type="button" onClick={onClose} className="h-11 flex-1 sm:flex-none">Avbryt</Button>
        <Button type="submit" form="receipt" variant="primary" disabled={pending} className="h-11 flex-1 sm:ml-auto sm:flex-none">{pending && <Loader2 className="size-4 animate-spin" />} Lagre</Button>
      </>}>
      <form id="receipt" onSubmit={save} className="space-y-4">
        <div>
          <label htmlFor="r-sup" className={label}>Leverandør</label>
          <select id="r-sup" className={inputClass + " h-11"} value={supplierId} onChange={(e) => setSupplierId(e.target.value)} autoFocus>
            <option value="">Velg leverandør</option>
            {suppliers.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            <option value={OTHER}>Annen (ikke i registeret)</option>
          </select>
          {supplierId === OTHER && (
            <input aria-label="Navn på leverandør" className={cn(inputClass, "mt-2 h-11")} value={other} onChange={(e) => setOther(e.target.value)} maxLength={200} placeholder="Navn på leverandør" />
          )}
        </div>
        <div>
          <label htmlFor="r-items" className={label}>Varer</label>
          <textarea id="r-items" rows={2} className={cn(inputClass, "h-auto py-2")} value={items} onChange={(e) => setItems(e.target.value)} maxLength={2000} placeholder="F.eks. kylling, laks, grønnsaker" />
        </div>
        <div>
          <label htmlFor="r-temp" className={label}>Temperatur ved mottak (kjølevarer)</label>
          <div className="relative max-w-40">
            <input id="r-temp" inputMode="decimal" className={inputClass + " h-11 pr-10"} value={temp} onChange={(e) => setTemp(e.target.value)} placeholder="Valgfritt" />
            <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted">°C</span>
          </div>
        </div>
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="text-sm font-medium">Kontroll</span>
            <Button type="button" className="h-9" onClick={() => { setPackaging(true); setDates(true); setLabelling(true); setAccepted(true); }}>
              <CheckCircle2 className="size-4" /> Alt OK
            </Button>
          </div>
          <div className="divide-y divide-line rounded-2xl border border-line px-4">
            <Check label="Emballasje hel og ren" value={packaging} onChange={setPackaging} />
            <Check label="Holdbarhet i orden" value={dates} onChange={setDates} />
            <Check label="Merking og allergener" value={labelling} onChange={setLabelling} />
            <Check label="Varene er tatt imot" value={accepted} onChange={setAccepted} />
          </div>
          <p className="mt-1.5 text-[12px] text-muted">Kontroller varene først. «Alt OK» setter alle punktene til OK.</p>
        </div>
        <div>
          <label htmlFor="r-comment" className={label}>Kommentar {anyIssue ? "(påkrevd)" : "(valgfritt)"}</label>
          <textarea id="r-comment" rows={2} className={cn(inputClass, "h-auto py-2")} value={comment} onChange={(e) => setComment(e.target.value)} maxLength={2000}
            placeholder={anyIssue ? "Hva var ikke i orden, og hva ble gjort?" : ""} />
        </div>
        {(isKitchen || staff.length > 0) && <WhoPicker staff={staff} value={who} onChange={setWho} required={isKitchen} id="r-who" />}
        {anyIssue && <p className="rounded-xl bg-warn-bg p-3 text-sm text-warn-fg">Det opprettes et avvik automatisk når noe ikke er i orden.</p>}
        {error && <p role="alert" className="text-sm text-crit-fg">{error}</p>}
      </form>
    </Sheet>
  );
}
