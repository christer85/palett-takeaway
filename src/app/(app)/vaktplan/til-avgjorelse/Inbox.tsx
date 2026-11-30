"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, Check, ClipboardEdit, Inbox as InboxIcon, Plane, Repeat, X } from "lucide-react";
import type { StaffContext } from "@/lib/data/staff";
import { shortDay } from "@/lib/period";
import { formatDayLong } from "@/lib/format";
import { osloTime } from "@/lib/time";
import { PageHeader } from "@/components/shell/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { decideRequest } from "../actions";

type Req = {
  id: string; employee_id: string; kind: "time_off" | "shift_swap" | "timesheet_fix" | "contract"; status: "pending" | "approved" | "rejected";
  message: string | null; shift_id: string | null; target_employee_id: string | null; starts_on: string | null; ends_on: string | null;
  payload: unknown; created_at: string; decided_at: string | null; shifts: { starts_at: string; ends_at: string; staff_role_id: string | null } | null;
};

const KIND = {
  time_off: { label: "Søknad om fri", icon: Plane },
  shift_swap: { label: "Vaktbytte", icon: Repeat },
  timesheet_fix: { label: "Timer som må rettes", icon: ClipboardEdit },
  contract: { label: "Avtale", icon: CalendarClock },
} as const;

export function Inbox({ crumbs, ctx, requests }: { crumbs: string[]; ctx: StaffContext; requests: Req[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [showDone, setShowDone] = useState(false);
  const name = (id: string | null) => ctx.employees.find((e) => e.id === id)?.name ?? "–";
  const list = requests.filter((r) => (showDone ? r.status !== "pending" : r.status === "pending"));

  const decide = (id: string, ok: boolean) =>
    start(async () => {
      const r = await decideRequest(id, ok);
      toast(r.message ?? "", r.ok ? "ok" : "error");
      router.refresh();
    });

  return (
    <>
      <PageHeader crumbs={crumbs} />
      <div className="mx-auto w-full max-w-3xl space-y-4 p-4 sm:p-6 lg:p-8">
        <div className="flex w-fit rounded-xl border border-line bg-card p-0.5">
          {[false, true].map((d) => (
            <button key={String(d)} onClick={() => setShowDone(d)} aria-pressed={showDone === d} className={cn("h-8 rounded-[10px] px-3 text-[13px]", showDone === d ? "bg-accent text-accent-text" : "text-muted")}>
              {d ? "Behandlet" : `Venter (${requests.filter((r) => r.status === "pending").length})`}
            </button>
          ))}
        </div>
        {list.length === 0 ? (
          <Card className="p-0"><EmptyState icon={InboxIcon} title="Ingenting å avgjøre" text="Søknader om fri, vaktbytter og rettinger havner her." /></Card>
        ) : (
          <ul className="space-y-3">
            {list.map((r) => {
              const K = KIND[r.kind];
              const p = (r.payload ?? {}) as { accepted_by_target?: boolean | null; days?: number; punched_out_at?: string };
              const waiting = r.kind === "shift_swap" && r.target_employee_id && p.accepted_by_target !== true;
              return (
                <li key={r.id}>
                  <Card className="p-5">
                    <div className="flex items-start gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-card-muted text-muted"><K.icon className="size-4" /></span>
                      <div className="min-w-0 flex-1 text-sm">
                        <p className="font-semibold text-ink">{K.label} · {name(r.employee_id)}</p>
                        {r.kind === "time_off" && r.starts_on && <p className="text-muted capitalize">{shortDay(r.starts_on)} – {shortDay(r.ends_on!)}{p.days ? ` · ${p.days} dager` : ""}</p>}
                        {r.shifts && (
                          <p className="text-muted capitalize">
                            Vakt {formatDayLong(new Date(r.shifts.starts_at))} {osloTime(r.shifts.starts_at)}–{osloTime(r.shifts.ends_at)}
                            {r.kind === "shift_swap" && ` → ${r.target_employee_id ? name(r.target_employee_id) : "ledig vakt"}`}
                          </p>
                        )}
                        {r.kind === "timesheet_fix" && p.punched_out_at && <p className="text-muted">Ønsket utstempling: {osloTime(p.punched_out_at)}</p>}
                        {r.message && <p className="mt-1 text-ink">«{r.message}»</p>}
                        {waiting && <Badge tone="warn" className="mt-2">Venter på svar fra {name(r.target_employee_id)}</Badge>}
                      </div>
                      {r.status === "pending" ? (
                        <div className="flex shrink-0 gap-2">
                          <Button className="h-9 px-3" disabled={pending} onClick={() => decide(r.id, false)} aria-label="Avslå"><X className="size-4" /></Button>
                          <Button variant="primary" className="h-9 px-3" disabled={pending || !!waiting} onClick={() => decide(r.id, true)}><Check className="size-4" /> Godkjenn</Button>
                        </div>
                      ) : (
                        <Badge tone={r.status === "approved" ? "ok" : "crit"}>{r.status === "approved" ? "Godkjent" : "Avslått"}</Badge>
                      )}
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}
