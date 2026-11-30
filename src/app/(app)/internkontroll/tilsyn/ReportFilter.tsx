"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { addDays, osloDateString } from "@/lib/format";

const KINDS = [
  { key: "mattilsynet", label: "Mattilsynet", hint: "Mattrygghet: temperatur, varemottak, renhold, allergener, avvik" },
  { key: "arbeidstilsynet", label: "Arbeidstilsynet", hint: "HMS: roller, risikoanalyser, avvik, årshjul, opplæring" },
  { key: "alle", label: "Alt", hint: "Hele internkontrollen" },
] as const;

export function ReportFilter({ kind, from, to }: { kind: string; from: string; to: string }) {
  const router = useRouter();
  const [k, setK] = useState(kind);
  const [f, setF] = useState(from);
  const [t, setT] = useState(to);
  const today = osloDateString();
  const go = (nk = k, nf = f, nt = t) => router.push(`?type=${nk}&fra=${nf}&til=${nt}`);
  return (
    <div className="space-y-3 rounded-2xl border border-gray-200 p-4 text-sm">
      <p className="text-base font-semibold">Tilsynsmodus</p>
      <div className="grid gap-2 sm:grid-cols-3">
        {KINDS.map((x) => (
          <button key={x.key} type="button" onClick={() => { setK(x.key); go(x.key); }}
            className={cn("rounded-xl border p-3 text-left", k === x.key ? "border-black bg-gray-50" : "border-gray-200 hover:bg-gray-50")}>
            <span className="block font-semibold">{x.label}</span>
            <span className="block text-[12px] text-gray-600">{x.hint}</span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-[13px]">Fra<input type="date" className={cn(inputClass, "mt-1 w-auto")} value={f} max={t} onChange={(e) => setF(e.target.value)} /></label>
        <label className="text-[13px]">Til<input type="date" className={cn(inputClass, "mt-1 w-auto")} value={t} min={f} max={today} onChange={(e) => setT(e.target.value)} /></label>
        <Button onClick={() => go()}>Oppdater</Button>
        {[30, 90, 365].map((d) => (
          <Button key={d} variant="ghost" onClick={() => { const nf = addDays(today, -(d - 1)); setF(nf); setT(today); go(k, nf, today); }}>
            Siste {d === 365 ? "år" : `${d} dager`}
          </Button>
        ))}
      </div>
    </div>
  );
}
