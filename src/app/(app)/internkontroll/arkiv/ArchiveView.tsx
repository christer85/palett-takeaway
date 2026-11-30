"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Archive, History, RotateCcw } from "lucide-react";
import { ikDateTime } from "@/lib/ik";
import { PageHeader } from "@/components/shell/PageHeader";
import { Badge, type Tone } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { restoreItem } from "./actions";
import { ARCHIVE_TABLES, AUDIT_LABEL, type ArchiveTable } from "./tables";

type Deleted = { table: ArchiveTable; id: string; title: string; deleted_at: string };
type Audit = { id: number; table_name: string; row_id: string; action: string; old_data: unknown; new_data: unknown; changed_by: string | null; changed_at: string };

const ACTION: Record<string, { label: string; tone: Tone }> = {
  insert: { label: "Opprettet", tone: "ok" },
  update: { label: "Endret", tone: "off" },
  delete: { label: "Slettet for godt", tone: "crit" },
  soft_delete: { label: "Slettet", tone: "crit" },
  restore: { label: "Gjenopprettet", tone: "ok" },
};
const HIDDEN = new Set(["updated_at", "created_at", "id", "location_id", "created_by"]);

function changedFields(a: Audit) {
  if (a.action !== "update" || !a.old_data || !a.new_data) return [];
  const o = a.old_data as Record<string, unknown>, n = a.new_data as Record<string, unknown>;
  return Object.keys(n).filter((k) => !HIDDEN.has(k) && JSON.stringify(o[k]) !== JSON.stringify(n[k]));
}
function titleOf(a: Audit) {
  const r = (a.new_data ?? a.old_data ?? {}) as Record<string, unknown>;
  return String(r.title ?? r.name ?? r.hazard ?? r.supplier ?? r.description ?? r.body ?? (r.value_c !== undefined ? `${r.value_c} °C` : ""));
}

export function ArchiveView({ crumbs, isAdmin, tab, deleted, audit, names, filter }: {
  crumbs: string[]; isAdmin: boolean; tab: "slettet" | "historikk"; deleted: Deleted[]; audit: Audit[]; names: Record<string, string>; filter: { tabell: string; fra: string };
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [type, setType] = useState<string>("");
  const [, start] = useTransition();
  const list = deleted.filter((d) => !type || d.table === type);
  const go = (params: Record<string, string>) => router.replace(`${pathname}?${new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString()}`);

  return (
    <>
      <PageHeader crumbs={crumbs} />
      <div className="space-y-4 p-4 sm:p-6 lg:p-8">
        <div className="inline-flex gap-1 rounded-xl bg-card-muted p-1" role="tablist">
          <button role="tab" aria-selected={tab === "slettet"} onClick={() => go({})} className={cn("flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium", tab === "slettet" ? "bg-card shadow-sm" : "text-muted")}><Archive className="size-4" /> Slettet</button>
          {isAdmin && <button role="tab" aria-selected={tab === "historikk"} onClick={() => go({ fane: "historikk" })} className={cn("flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium", tab === "historikk" ? "bg-card shadow-sm" : "text-muted")}><History className="size-4" /> Historikk</button>}
        </div>

        {tab === "slettet" ? (
          <>
            <select aria-label="Type" className={cn(inputClass.replace("w-full", "w-auto"), "h-9 text-[13px]")} value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">Alle typer ({deleted.length})</option>
              {(Object.keys(ARCHIVE_TABLES) as ArchiveTable[]).map((t) => {
                const n = deleted.filter((d) => d.table === t).length;
                return n ? <option key={t} value={t}>{ARCHIVE_TABLES[t].label} ({n})</option> : null;
              })}
            </select>
            {list.length === 0 ? (
              <Card className="p-0"><EmptyState icon={Archive} title="Arkivet er tomt" text="Det som slettes i internkontrollen, havner her og kan gjenopprettes." /></Card>
            ) : (
              <Card className="p-0">
                <ul className="divide-y divide-line">
                  {list.map((d) => {
                    const href = ARCHIVE_TABLES[d.table].href;
                    return (
                      <li key={`${d.table}-${d.id}`} className="flex items-center gap-3 px-4 py-3 text-sm">
                        <Badge tone="off">{ARCHIVE_TABLES[d.table].label}</Badge>
                        <span className="min-w-0 flex-1 truncate">{href ? <Link href={href(d.id)} className="hover:underline">{d.title || "–"}</Link> : d.title || "–"}</span>
                        <span className="hidden text-[12px] text-muted sm:inline">slettet {ikDateTime(d.deleted_at)}</span>
                        <Button className="h-8 px-2.5 text-[13px]" onClick={() => start(async () => { const r = await restoreItem(d.table, d.id); toast(r.message, r.ok ? "ok" : "error"); if (r.ok) router.refresh(); })}>
                          <RotateCcw className="size-3.5" /> Gjenopprett
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            )}
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <select aria-label="Type" className={cn(inputClass.replace("w-full", "w-auto"), "h-9 text-[13px]")} value={filter.tabell} onChange={(e) => go({ fane: "historikk", tabell: e.target.value, fra: filter.fra })}>
                <option value="">Alt</option>
                {Object.entries(AUDIT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <label className="flex items-center gap-2 text-[13px] text-muted">Fra
                <input type="date" className={cn(inputClass, "h-9 w-auto text-[13px]")} value={filter.fra} onChange={(e) => go({ fane: "historikk", tabell: filter.tabell, fra: e.target.value })} />
              </label>
              <span className="ml-auto text-[12px] text-muted">Viser siste {audit.length} endringer</span>
            </div>
            {audit.length === 0 ? <Card className="p-0"><EmptyState icon={History} title="Ingen endringer" text="Prøv et annet filter." /></Card> : (
              <Card className="overflow-x-auto p-0">
                <table className="w-full text-[13px]">
                  <thead className="border-b border-line bg-card-muted text-left text-muted">
                    <tr><th className="px-4 py-2 font-medium">Tid</th><th className="px-4 py-2 font-medium">Hvem</th><th className="px-4 py-2 font-medium">Hva</th><th className="px-4 py-2 font-medium">Handling</th><th className="px-4 py-2 font-medium">Endrede felt</th></tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {audit.map((a) => (
                      <tr key={a.id} className="align-top">
                        <td className="px-4 py-2 whitespace-nowrap tabular-nums text-muted">{ikDateTime(a.changed_at)}</td>
                        <td className="px-4 py-2 whitespace-nowrap">{a.changed_by ? names[a.changed_by] ?? "Ukjent" : "System"}</td>
                        <td className="px-4 py-2"><span className="text-muted">{AUDIT_LABEL[a.table_name] ?? a.table_name}:</span> {titleOf(a).slice(0, 80)}</td>
                        <td className="px-4 py-2"><Badge tone={ACTION[a.action]?.tone ?? "off"}>{ACTION[a.action]?.label ?? a.action}</Badge></td>
                        <td className="px-4 py-2 text-muted">{changedFields(a).join(", ")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            )}
            <p className="text-[12px] text-muted">Historikken kan ikke endres eller slettes. Den viser hvem som gjorde hva, og når.</p>
          </>
        )}
      </div>
    </>
  );
}
