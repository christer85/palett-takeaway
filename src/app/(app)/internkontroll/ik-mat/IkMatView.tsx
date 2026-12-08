"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { ClipboardList, PackageCheck, Thermometer } from "lucide-react";
import { PageHeader } from "@/components/shell/PageHeader";
import { cn } from "@/components/ui/cn";
import type { Checklist, CleaningLog, Receipt, TempLog, Unit } from "./types";
import { TemperaturePanel } from "./TemperaturePanel";
import { ReceiptsPanel } from "./ReceiptsPanel";
import { CleaningPanel } from "./CleaningPanel";
import type { Staff } from "@/components/ik/WhoPicker";

type Tab = "temperatur" | "varemottak" | "renhold";

export function IkMatView(props: {
  crumbs: string[];
  isManager: boolean;
  tab: Tab;
  openUnit: string | null;
  units: Unit[];
  temps: TempLog[];
  receipts: Receipt[];
  checklists: Checklist[];
  cleaning: CleaningLog[];
  suppliers: { id: string; name: string }[];
  names: Record<string, string>;
  isKitchen: boolean;
  staff: Staff[];
  myEmployeeId: string | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [tab, setTab] = useState<Tab>(props.tab);
  const go = (t: Tab) => {
    setTab(t);
    router.replace(t === "temperatur" ? pathname : `${pathname}?fane=${t}`, { scroll: false });
  };
  const tabs = [
    { key: "temperatur" as const, label: "Temperatur", icon: Thermometer },
    { key: "varemottak" as const, label: "Varemottak", icon: PackageCheck },
    { key: "renhold" as const, label: "Renhold", icon: ClipboardList },
  ];

  return (
    <>
      <PageHeader crumbs={props.crumbs} />
      <div className="space-y-5 p-4 pb-24 sm:p-6 lg:p-8">
        <div className="grid grid-cols-3 gap-1 rounded-2xl bg-card-muted p-1 sm:inline-grid sm:w-auto" role="tablist" aria-label="IK-Mat">
          {tabs.map((t) => (
            <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => go(t.key)}
              className={cn("flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium",
                tab === t.key ? "bg-card text-ink shadow-sm" : "text-muted hover:text-ink")}>
              <t.icon className="size-4" /> {t.label}
            </button>
          ))}
        </div>

        {tab === "temperatur" && <TemperaturePanel isManager={props.isManager} isKitchen={props.isKitchen} staff={props.staff} myEmployeeId={props.myEmployeeId} units={props.units} logs={props.temps} names={props.names} openUnit={props.openUnit} />}
        {tab === "varemottak" && <ReceiptsPanel isManager={props.isManager} isKitchen={props.isKitchen} staff={props.staff} myEmployeeId={props.myEmployeeId} receipts={props.receipts} suppliers={props.suppliers} names={props.names} />}
        {tab === "renhold" && <CleaningPanel isManager={props.isManager} isKitchen={props.isKitchen} staff={props.staff} myEmployeeId={props.myEmployeeId} checklists={props.checklists} logs={props.cleaning} names={props.names} />}
      </div>
    </>
  );
}
