"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, Check, ClipboardCopy, ExternalLink, Loader2, Mail, PackageCheck, Phone, Plus, Printer, Search, Send, Trash2, Undo2, X } from "lucide-react";
import { PageHeader } from "@/components/shell/PageHeader";
import { Card, CardTitle } from "@/components/ui/Card";
import { Button, buttonClass } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { formatKr, oreToInput, parseKr } from "@/lib/format";
import { ikDate, ikDateTime } from "@/lib/ik";
import { ORDER_METHOD_LABEL, PO_STATUS, dateNo, formatQty, numToInput, orderEmail, parseNum, portalList, slotText, type OrderMethod } from "@/lib/stock";
import type { PurchaseOrderDetail } from "@/lib/data/stock";
import { addPoLine, removePoLine, setPoStatus, updatePo, updatePoLine } from "../../actions";
import { ReceiveSheet } from "./ReceiveSheet";

type ItemOpt = { id: string; name: string; article_no: string | null; supplier_id: string | null; supplier_article_no: string | null; order_unit_name: string; order_unit_factor: number; base_unit: string; price_ore: number | null };

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast(`${what} er kopiert.`);
  } catch {
    toast("Kunne ikke kopiere. Merk teksten og kopier selv.", "error");
  }
}

export function OrderDetail({
  crumbs,
  po,
  items,
  names,
  sender,
  isManager,
  isAdmin,
}: {
  crumbs: string[];
  po: PurchaseOrderDetail;
  items: ItemOpt[];
  names: Record<string, string>;
  sender: string;
  isManager: boolean;
  isAdmin: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [adding, setAdding] = useState(false);
  const [receiving, setReceiving] = useState(false);
  const [confirm, setConfirm] = useState<null | "kansellert" | "mottatt" | "utkast">(null);
  const draft = po.status === "utkast";
  const editable = draft && isManager;
  const s = PO_STATUS[po.status];
  const method = po.supplier.order_method as OrderMethod;
  const total = po.lines.reduce((sum, l) => sum + Math.round(l.qty * (l.unit_price_ore ?? 0)), 0);
  const belowMin = po.supplier.min_order_ore ? total < po.supplier.min_order_ore : false;
  const email = useMemo(() => orderEmail({ ...po, supplier: po.supplier, location: po.location, lines: po.lines, sender }), [po, sender]);
  const to = po.supplier.order_email || po.supplier.email || "";
  const anyDeviation = po.lines.some((l) => Math.abs(l.received - l.qty) > 0.0005);
  const receiving_open = ["sendt", "delvis_mottatt"].includes(po.status);

  const run = (fn: () => Promise<{ ok: boolean; message?: string }>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      if (r.message) toast(r.message, r.ok ? "ok" : "error");
      if (r.ok) {
        after?.();
        router.refresh();
      }
    });

  return (
    <>
      <PageHeader
        crumbs={crumbs}
        status={<Badge tone={s.tone}>{s.label}</Badge>}
        actions={
          <>
            <Link href="/lager/bestillinger" className={buttonClass("ghost")}><ArrowLeft className="size-4" /> Alle</Link>
            <Button onClick={() => window.print()}><Printer className="size-4" /> Skriv ut / PDF</Button>
            {receiving_open && <Button variant="primary" onClick={() => setReceiving(true)}><PackageCheck className="size-4" /> Ta imot varer</Button>}
          </>
        }
      />

      {/* Skjerm */}
      <div className="mx-auto w-full max-w-4xl space-y-4 p-4 sm:p-6 lg:p-8 print:hidden">
        <Card>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-lg font-semibold text-ink">{po.supplier.name}</p>
              <p className="text-sm text-muted">
                {ORDER_METHOD_LABEL[method]}
                {po.supplier.customer_number && ` · kundenr. ${po.supplier.customer_number}`}
                {po.supplier.contact_name && ` · ${po.supplier.contact_name}`}
                {po.supplier.phone && ` · ${po.supplier.phone}`}
              </p>
              {po.supplier.slots.length > 0 && <p className="mt-1 text-[13px] text-muted">{po.supplier.slots.map((x) => slotText({ ...x, order_cutoff: x.order_cutoff })).join(" · ")}</p>}
            </div>
            <div className="text-right text-[13px] text-muted">
              <p>Laget {ikDate(po.created_at)}{po.created_by && names[po.created_by] ? ` av ${names[po.created_by]}` : ""}</p>
              {po.sent_at && <p>Sendt {ikDateTime(po.sent_at)}{po.sent_by && names[po.sent_by] ? ` av ${names[po.sent_by]}` : ""}</p>}
              {po.closed_at && <p>Avsluttet {ikDate(po.closed_at)}</p>}
            </div>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-[180px_1fr]">
            <div>
              <label htmlFor="exp" className="mb-1.5 block text-sm font-medium text-ink">Ønsket levering</label>
              <input
                id="exp"
                type="date"
                className={inputClass}
                defaultValue={po.expected_date ?? ""}
                disabled={!isManager || !["utkast", "sendt", "delvis_mottatt"].includes(po.status) || pending}
                onBlur={(e) => e.target.value !== (po.expected_date ?? "") && run(() => updatePo(po.id, { expected_date: e.target.value || null }))}
              />
            </div>
            <div>
              <label htmlFor="note" className="mb-1.5 block text-sm font-medium text-ink">Merknad til leverandøren</label>
              <input
                id="note"
                className={inputClass}
                defaultValue={po.note ?? ""}
                disabled={!editable || pending}
                placeholder="F.eks. «lever bakdøren»"
                onBlur={(e) => e.target.value !== (po.note ?? "") && run(() => updatePo(po.id, { note: e.target.value }))}
              />
            </div>
          </div>
        </Card>

        <Card className="p-0">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <CardTitle>Varer</CardTitle>
            {editable && <Button variant="ghost" onClick={() => setAdding(true)}><Plus className="size-4" /> Legg til vare</Button>}
          </div>
          {po.lines.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted">Ingen varer ennå.{editable && " Trykk «Legg til vare»."}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead>
                  <tr className="border-b border-line text-left text-[12px] text-muted">
                    <th className="px-4 py-2 font-medium">Lev. art.nr</th>
                    <th className="px-3 py-2 font-medium">Vare</th>
                    <th className="px-3 py-2 text-right font-medium">Antall</th>
                    {!draft && <th className="px-3 py-2 text-right font-medium">Mottatt</th>}
                    <th className="hidden px-3 py-2 text-right font-medium sm:table-cell">Pris</th>
                    <th className="px-3 py-2 text-right font-medium">Sum</th>
                    {editable && <th className="w-10" />}
                  </tr>
                </thead>
                <tbody>
                  {po.lines.map((l) => (
                    <LineRow key={l.id} l={l} draft={draft} editable={editable} isAdmin={isAdmin} pending={pending} run={run} />
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-line">
                    <td colSpan={draft ? 3 : 4} className="px-4 py-2.5 text-right text-muted">Sum eks. mva</td>
                    <td className="hidden sm:table-cell" />
                    <td className="px-3 py-2.5 text-right font-semibold tabular">{formatKr(total)}</td>
                    {editable && <td />}
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
          {belowMin && (
            <p className="flex items-center gap-2 border-t border-line bg-warn-bg px-4 py-2.5 text-[13px] text-warn-fg">
              <AlertTriangle className="size-4" /> Under minste ordreverdi hos {po.supplier.name} ({formatKr(po.supplier.min_order_ore!)}).
            </p>
          )}
          {!draft && anyDeviation && po.lines.some((l) => l.received > 0) && (
            <p className="flex items-center gap-2 border-t border-line px-4 py-2.5 text-[13px] text-muted">
              <AlertTriangle className="size-4 text-warn-fg" /> Gul = avvik mellom bestilt og mottatt.
            </p>
          )}
        </Card>

        {/* Sending */}
        {(draft || po.status === "sendt") && po.lines.length > 0 && isManager && (
          <Card>
            <CardTitle className="flex items-center gap-2"><Send className="size-4 text-muted" /> {draft ? "Send bestillingen" : "Sendt"}</CardTitle>
            {method === "epost" && (
              <div className="mt-3 space-y-3">
                <p className="text-sm text-muted">Til: <span className="text-ink">{to || "mangler e-postadresse – legg den inn på leverandøren"}</span></p>
                <div>
                  <p className="mb-1 text-[12px] font-medium text-muted">Emne</p>
                  <p className="rounded-xl bg-card-muted px-3 py-2 text-sm text-ink">{email.subject}</p>
                </div>
                <div>
                  <p className="mb-1 text-[12px] font-medium text-muted">Tekst</p>
                  <pre className="max-h-72 overflow-auto rounded-xl bg-card-muted px-3 py-2 font-mono text-[12px] whitespace-pre-wrap text-ink">{email.body}</pre>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={`mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(email.subject)}&body=${encodeURIComponent(email.body)}`}
                    className={buttonClass(draft ? "primary" : "secondary")}
                  >
                    <Mail className="size-4" /> Åpne i e-postprogram
                  </a>
                  <Button onClick={() => copy(email.body, "Teksten")}><ClipboardCopy className="size-4" /> Kopier tekst</Button>
                  <Button onClick={() => window.print()}><Printer className="size-4" /> PDF</Button>
                </div>
                <p className="text-[12px] text-muted">For PDF: velg «Lagre som PDF» i utskriftsvinduet og legg filen ved e-posten.</p>
              </div>
            )}
            {(method === "portal" || method === "edi") && (
              <div className="mt-3 space-y-3">
                <p className="text-sm text-muted">Legg inn disse i {method === "portal" ? "nettportalen" : "leverandørens system"}. Listen er «art.nr – antall» og kan limes inn i hurtigbestilling.</p>
                <pre className="max-h-72 overflow-auto rounded-xl bg-card-muted px-3 py-2 font-mono text-[13px] text-ink">{portalList(po.lines)}</pre>
                <div className="flex flex-wrap gap-2">
                  <Button onClick={() => copy(portalList(po.lines), "Listen")}><ClipboardCopy className="size-4" /> Kopier liste</Button>
                  {po.supplier.portal_url && (
                    <a href={po.supplier.portal_url} target="_blank" rel="noopener noreferrer" className={buttonClass(draft ? "primary" : "secondary")}>
                      <ExternalLink className="size-4" /> Åpne portalen
                    </a>
                  )}
                </div>
                {po.supplier.customer_number && <p className="text-[13px] text-muted">Kundenummer: <span className="font-mono text-ink">{po.supplier.customer_number}</span></p>}
              </div>
            )}
            {method === "telefon" && <PhoneChecklist po={po} />}
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
              {draft ? (
                <>
                  <Button variant="primary" disabled={pending} onClick={() => run(() => setPoStatus(po.id, "sendt"))}>
                    {pending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} Merk som sendt
                  </Button>
                  <span className="text-[13px] text-muted">Når den er merket som sendt, låses linjene og varene vises som «bestilt».</span>
                </>
              ) : (
                <Button variant="ghost" disabled={pending} onClick={() => setConfirm("utkast")}><Undo2 className="size-4" /> Angre «sendt»</Button>
              )}
            </div>
          </Card>
        )}

        {/* Mottak */}
        {(po.receiptLog.length > 0 || po.receipts.length > 0) && (
          <Card>
            <CardTitle className="flex items-center gap-2"><PackageCheck className="size-4 text-muted" /> Varemottak</CardTitle>
            <ul className="mt-3 space-y-2 text-[13px]">
              {groupReceipts(po).map((g) => (
                <li key={g.at} className="rounded-xl bg-card-muted px-3 py-2">
                  <p className="font-medium text-ink">{ikDateTime(g.at)}{g.by && names[g.by] ? ` · ${names[g.by]}` : ""}</p>
                  <p className="text-muted">{g.lines.map((x) => `${x.name} ${formatQty(x.qty)} ${x.unit}`).join(", ")}</p>
                </li>
              ))}
              {po.receipts.map((r) => (
                <li key={r.id} className={cn("rounded-xl px-3 py-2", r.accepted && r.packaging_ok && r.dates_ok && r.labelling_ok ? "bg-ok-bg/50" : "bg-warn-bg")}>
                  <p className="font-medium text-ink">
                    IK-kontroll {ikDateTime(r.received_at)}: {r.accepted ? "godkjent" : "avvist"}
                    {r.temperature_c !== null && ` · ${String(r.temperature_c).replace(".", ",")} °C`}
                  </p>
                  {(!r.packaging_ok || !r.dates_ok || !r.labelling_ok || r.comment) && (
                    <p className="text-muted">
                      {[!r.packaging_ok && "emballasje", !r.dates_ok && "holdbarhet", !r.labelling_ok && "merking"].filter(Boolean).join(", ")}
                      {r.comment && ` ${r.comment}`}
                    </p>
                  )}
                  {r.deviation_id && <Link href={`/internkontroll/avvik?id=${r.deviation_id}`} className="text-accent hover:underline">Se avviket</Link>}
                </li>
              ))}
            </ul>
          </Card>
        )}

        {isManager && (
          <div className="flex flex-wrap gap-2">
            {po.status === "delvis_mottatt" && (
              <Button onClick={() => setConfirm("mottatt")}><Check className="size-4" /> Avslutt – resten kommer ikke</Button>
            )}
            {["utkast", "sendt"].includes(po.status) && (
              <Button variant="ghost" className="text-crit-fg" onClick={() => setConfirm("kansellert")}><Trash2 className="size-4" /> Kanseller bestillingen</Button>
            )}
          </div>
        )}
      </div>

      {/* Utskrift / PDF */}
      <PrintDocument po={po} total={total} sender={sender} />

      {adding && <AddItemModal po={po} items={items} onClose={() => setAdding(false)} />}
      {receiving && <ReceiveSheet po={po} onClose={() => setReceiving(false)} />}

      <Modal open={!!confirm} onClose={() => setConfirm(null)} title={confirm === "kansellert" ? "Kansellere bestillingen?" : confirm === "mottatt" ? "Avslutte bestillingen?" : "Angre «sendt»?"}>
        <p className="text-sm text-muted">
          {confirm === "kansellert" && "Bestillingen blir stående i historikken som kansellert. Husk å gi beskjed til leverandøren hvis den allerede er sendt."}
          {confirm === "mottatt" && "Varer som ikke er mottatt, regnes ikke lenger som «bestilt». Avviket blir stående på bestillingen."}
          {confirm === "utkast" && "Bestillingen blir et utkast igjen, slik at du kan endre linjene. Gjør dette bare hvis den ikke faktisk er sendt."}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={() => setConfirm(null)}>Avbryt</Button>
          <Button variant="primary" disabled={pending} onClick={() => run(() => setPoStatus(po.id, confirm!), () => setConfirm(null))}>
            {pending && <Loader2 className="size-4 animate-spin" />} Ja
          </Button>
        </div>
      </Modal>
    </>
  );
}

function LineRow({
  l,
  draft,
  editable,
  isAdmin,
  pending,
  run,
}: {
  l: PurchaseOrderDetail["lines"][number];
  draft: boolean;
  editable: boolean;
  isAdmin: boolean;
  pending: boolean;
  run: (fn: () => Promise<{ ok: boolean; message?: string }>) => void;
}) {
  const [qty, setQty] = useState(numToInput(l.qty));
  const [price, setPrice] = useState(l.unit_price_ore !== null ? oreToInput(l.unit_price_ore) : "");
  const deviation = !draft && l.received > 0 && Math.abs(l.received - l.qty) > 0.0005;
  const sum = Math.round(l.qty * (l.unit_price_ore ?? 0));
  return (
    <tr className={cn("border-b border-line last:border-0", deviation && "bg-warn-bg/50")}>
      <td className="px-4 py-2 font-mono text-[12px] text-muted">{l.supplier_article_no ?? "–"}</td>
      <td className="px-3 py-2">
        <span className="text-ink">{l.name}</span>
        <span className="block text-[11px] text-muted">{l.order_unit_name}{l.order_unit_factor !== 1 && ` à ${formatQty(l.order_unit_factor)} ${l.base_unit}`}</span>
      </td>
      <td className="px-3 py-2 text-right">
        {editable ? (
          <input
            inputMode="decimal"
            className={cn(inputClass, "ml-auto h-8 w-20 text-right tabular")}
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            onBlur={() => {
              const n = parseNum(qty);
              if (n && n > 0 && n !== l.qty) run(() => updatePoLine(l.id, n));
              else setQty(numToInput(l.qty));
            }}
            disabled={pending}
            aria-label={`Antall ${l.name}`}
          />
        ) : (
          <span className="tabular">{formatQty(l.qty)} {l.order_unit_name}</span>
        )}
      </td>
      {!draft && (
        <td className={cn("px-3 py-2 text-right tabular", deviation ? "font-medium text-warn-fg" : l.received > 0 ? "text-ok-fg" : "text-muted")}>
          {formatQty(l.received)}
          {deviation && <span className="block text-[11px]">{l.received > l.qty ? "+" : "−"}{formatQty(Math.abs(l.received - l.qty))}</span>}
        </td>
      )}
      <td className="hidden px-3 py-2 text-right sm:table-cell">
        {editable && isAdmin ? (
          <input
            inputMode="decimal"
            className={cn(inputClass, "ml-auto h-8 w-24 text-right tabular")}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            onBlur={() => {
              const p = price.trim() ? parseKr(price) : null;
              if (price.trim() && p === null) return setPrice(l.unit_price_ore !== null ? oreToInput(l.unit_price_ore) : "");
              if (p !== l.unit_price_ore) run(() => updatePoLine(l.id, l.qty, p));
            }}
            disabled={pending}
            aria-label={`Pris ${l.name}`}
          />
        ) : (
          <span className="tabular text-muted">{l.unit_price_ore !== null ? formatKr(l.unit_price_ore) : "–"}</span>
        )}
      </td>
      <td className="px-3 py-2 text-right tabular">{l.unit_price_ore !== null ? formatKr(sum) : "–"}</td>
      {editable && (
        <td className="pr-3">
          <button type="button" disabled={pending} onClick={() => run(() => removePoLine(l.id))} className="rounded-lg p-1.5 text-muted hover:bg-card-muted hover:text-crit-fg" aria-label={`Fjern ${l.name}`}>
            <X className="size-4" />
          </button>
        </td>
      )}
    </tr>
  );
}

function AddItemModal({ po, items, onClose }: { po: PurchaseOrderDetail; items: ItemOpt[]; onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [all, setAll] = useState(false);
  const [sel, setSel] = useState<ItemOpt | null>(null);
  const [qty, setQty] = useState("1");
  const [pending, start] = useTransition();
  const inOrder = new Set(po.lines.map((l) => l.item_id));
  const list = items
    .filter((i) => all || i.supplier_id === po.supplier_id)
    .filter((i) => {
      const q = query.trim().toLowerCase();
      return !q || i.name.toLowerCase().includes(q) || i.article_no?.toLowerCase().includes(q) || i.supplier_article_no?.toLowerCase().includes(q);
    })
    .slice(0, 50);

  return (
    <Modal open onClose={onClose} title="Legg til vare">
      {!sel ? (
        <div className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
            <input autoFocus className={cn(inputClass, "pl-9")} placeholder="Søk vare eller art.nr" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <label className="flex items-center gap-2 text-[13px] text-muted">
            <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} className="accent-[var(--accent)]" /> Vis også varer fra andre leverandører
          </label>
          <ul className="max-h-72 divide-y divide-line overflow-y-auto rounded-xl border border-line">
            {list.map((i) => (
              <li key={i.id}>
                <button type="button" onClick={() => setSel(i)} className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-card-muted">
                  <span>
                    <span className="text-ink">{i.name}</span>
                    {inOrder.has(i.id) && <span className="ml-2 text-[11px] text-accent">på bestillingen</span>}
                    <span className="block text-[11px] text-muted">{i.supplier_article_no ?? i.article_no ?? ""} · {i.order_unit_name}</span>
                  </span>
                  {i.price_ore !== null && <span className="text-[12px] text-muted tabular">{formatKr(i.price_ore)}</span>}
                </button>
              </li>
            ))}
            {list.length === 0 && <li className="px-3 py-4 text-sm text-muted">{all ? "Ingen treff." : "Ingen varer med denne leverandøren. Huk av for å vise alle."}</li>}
          </ul>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-xl bg-card-muted px-3 py-2">
            <p className="text-sm font-medium text-ink">{sel.name}</p>
            <button type="button" className="text-[13px] text-accent hover:underline" onClick={() => setSel(null)}>Bytt</button>
          </div>
          <div>
            <label htmlFor="add-qty" className="mb-1.5 block text-sm font-medium text-ink">Antall {sel.order_unit_name}</label>
            <input id="add-qty" autoFocus inputMode="decimal" className={cn(inputClass, "tabular")} value={qty} onChange={(e) => setQty(e.target.value)} />
            {parseNum(qty) && sel.order_unit_factor !== 1 ? <p className="mt-1 text-[12px] text-muted">= {formatQty(parseNum(qty)! * sel.order_unit_factor)} {sel.base_unit}</p> : null}
          </div>
          <div className="flex justify-end gap-2">
            <Button onClick={onClose}>Avbryt</Button>
            <Button
              variant="primary"
              disabled={pending || !parseNum(qty)}
              onClick={() =>
                start(async () => {
                  const r = await addPoLine(po.id, sel.id, parseNum(qty)!);
                  toast(r.message ?? "", r.ok ? "ok" : "error");
                  if (r.ok) {
                    router.refresh();
                    setSel(null);
                    setQty("1");
                    setQuery("");
                  }
                })
              }
            >
              {pending && <Loader2 className="size-4 animate-spin" />} Legg til
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

function PhoneChecklist({ po }: { po: PurchaseOrderDetail }) {
  const [done, setDone] = useState<Record<string, boolean>>({});
  return (
    <div className="mt-3 space-y-3">
      <div className="flex flex-wrap items-center gap-3 rounded-xl bg-card-muted px-3 py-2 text-sm">
        <Phone className="size-4 text-muted" />
        {po.supplier.phone ? <a href={`tel:${po.supplier.phone.replace(/\s/g, "")}`} className="font-medium text-accent hover:underline">{po.supplier.phone}</a> : <span className="text-muted">Telefonnummer mangler</span>}
        {po.supplier.contact_name && <span className="text-muted">Spør etter {po.supplier.contact_name}</span>}
        {po.supplier.customer_number && <span className="text-muted">Kundenr. <span className="font-mono text-ink">{po.supplier.customer_number}</span></span>}
      </div>
      <ul className="divide-y divide-line rounded-xl border border-line">
        {po.lines.map((l) => (
          <li key={l.id}>
            <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm">
              <input type="checkbox" className="size-4 accent-[var(--accent)]" checked={!!done[l.id]} onChange={(e) => setDone({ ...done, [l.id]: e.target.checked })} />
              <span className={cn("flex-1", done[l.id] && "text-muted line-through")}>{l.name}</span>
              <span className="font-mono text-[12px] text-muted">{l.supplier_article_no}</span>
              <span className="font-medium tabular">{formatQty(l.qty)} {l.order_unit_name}</span>
            </label>
          </li>
        ))}
      </ul>
      {po.expected_date && <p className="text-[13px] text-muted">Husk å avtale levering {dateNo(po.expected_date)}.</p>}
    </div>
  );
}

function groupReceipts(po: PurchaseOrderDetail) {
  const byLine = new Map(po.lines.map((l) => [l.id, l]));
  const groups = new Map<string, { at: string; by: string | null; lines: { name: string; qty: number; unit: string }[] }>();
  for (const r of po.receiptLog) {
    const l = byLine.get(r.line_id);
    if (!l) continue;
    const g = groups.get(r.occurred_at) ?? { at: r.occurred_at, by: r.created_by, lines: [] };
    g.lines.push({ name: l.name, qty: r.qty / l.order_unit_factor, unit: l.order_unit_name });
    groups.set(r.occurred_at, g);
  }
  return [...groups.values()];
}

function PrintDocument({ po, total, sender }: { po: PurchaseOrderDetail; total: number; sender: string }) {
  const loc = po.location;
  return (
    <div className="hidden bg-white p-8 text-[12px] text-black print:block">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-2xl font-bold">Bestilling #{po.number}</p>
          <p>Dato: {ikDate(po.sent_at ?? po.created_at)}</p>
          {po.expected_date && <p>Ønsket levering: {dateNo(po.expected_date)}</p>}
        </div>
        <div className="text-right">
          <p className="font-semibold">Palett {loc.name}</p>
          {loc.street && <p>{loc.street}</p>}
          {(loc.postal_code || loc.city) && <p>{[loc.postal_code, loc.city].filter(Boolean).join(" ")}</p>}
          {loc.phone && <p>Tlf. {loc.phone}</p>}
          {loc.email && <p>{loc.email}</p>}
        </div>
      </div>
      <div className="mt-6">
        <p className="font-semibold">Til: {po.supplier.name}</p>
        {po.supplier.contact_name && <p>Att.: {po.supplier.contact_name}</p>}
        {po.supplier.customer_number && <p>Vårt kundenummer: {po.supplier.customer_number}</p>}
      </div>
      <table className="mt-6 w-full border-collapse">
        <thead>
          <tr className="border-b-2 border-black text-left">
            <th className="py-1 pr-2">Art.nr</th>
            <th className="py-1 pr-2">Vare</th>
            <th className="py-1 pr-2 text-right">Antall</th>
            <th className="py-1 pr-2">Enhet</th>
            <th className="py-1 pr-2 text-right">Pris</th>
            <th className="py-1 text-right">Sum</th>
          </tr>
        </thead>
        <tbody>
          {po.lines.map((l) => (
            <tr key={l.id} className="border-b border-gray-300">
              <td className="py-1 pr-2 font-mono">{l.supplier_article_no ?? ""}</td>
              <td className="py-1 pr-2">{l.name}</td>
              <td className="py-1 pr-2 text-right">{formatQty(l.qty)}</td>
              <td className="py-1 pr-2">{l.order_unit_name}</td>
              <td className="py-1 pr-2 text-right">{l.unit_price_ore !== null ? formatKr(l.unit_price_ore) : ""}</td>
              <td className="py-1 text-right">{l.unit_price_ore !== null ? formatKr(Math.round(l.qty * l.unit_price_ore)) : ""}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={5} className="pt-2 text-right font-semibold">Sum eks. mva</td>
            <td className="pt-2 text-right font-semibold">{formatKr(total)}</td>
          </tr>
        </tfoot>
      </table>
      {po.note && <p className="mt-4">Merknad: {po.note}</p>}
      <p className="mt-8">Med vennlig hilsen<br />{sender}<br />Palett {loc.name}</p>
    </div>
  );
}
