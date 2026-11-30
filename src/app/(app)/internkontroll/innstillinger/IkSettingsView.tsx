"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import type { IkContext } from "@/lib/data/ik";
import { PageHeader } from "@/components/shell/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { toast } from "@/components/ui/Toast";
import { inputClass } from "@/components/forms/Field";
import { saveIkRoles, type IkRoles } from "./actions";

const ROLES: { key: keyof IkRoles; label: string; help: string }[] = [
  { key: "general_manager_id", label: "Daglig leder", help: "Har det overordnede ansvaret for internkontrollen." },
  { key: "hms_responsible_id", label: "HMS-ansvarlig", help: "Følger opp HMS-avvik, risikoanalyser og årshjul." },
  { key: "safety_rep_id", label: "Verneombud", help: "Påkrevd når det er 10 eller flere ansatte. Ved færre kan dere avtale en annen ordning." },
  { key: "food_safety_responsible_id", label: "Ansvarlig for mattrygghet", help: "Følger opp IK-Mat: temperatur, varemottak, renhold og allergener." },
];

export function IkSettingsView({ crumbs, employees, values }: { crumbs: string[]; employees: IkContext["employees"]; values: IkRoles }) {
  const router = useRouter();
  const [v, setV] = useState(values);
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(v) !== JSON.stringify(values);
  return (
    <>
      <PageHeader crumbs={crumbs} />
      <div className="mx-auto w-full max-w-2xl space-y-6 p-4 sm:p-6 lg:p-8">
        <Card>
          <CardTitle>Roller i internkontrollen</CardTitle>
          <p className="mt-0.5 text-sm text-muted">Vises i oversikten og i en eventuell tilsynsrapport. Personene må ha et medarbeiderkort.</p>
          <div className="mt-5 space-y-5">
            {ROLES.map((r) => (
              <div key={r.key}>
                <label htmlFor={r.key} className="mb-1.5 block text-sm font-medium">{r.label}</label>
                <select id={r.key} className={inputClass} value={v[r.key]} onChange={(e) => setV({ ...v, [r.key]: e.target.value })}>
                  <option value="">Ikke valgt</option>
                  {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
                </select>
                <p className="mt-1 text-[12px] text-muted">{r.help}</p>
              </div>
            ))}
          </div>
          <div className="mt-6 flex justify-end">
            <Button variant="primary" disabled={!dirty || pending}
              onClick={() => start(async () => { const r = await saveIkRoles(v); toast(r.message, r.ok ? "ok" : "error"); if (r.ok) router.refresh(); })}>
              {pending && <Loader2 className="size-4 animate-spin" />} Lagre
            </Button>
          </div>
        </Card>
        <Card>
          <CardTitle>Annet oppsett</CardTitle>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link href="/internkontroll/ik-mat" className="text-accent hover:underline">Kjøl, frys og renholdslister</Link> <span className="text-muted">– under IK-Mat</span></li>
            <li><Link href="/internkontroll/arshjul" className="text-accent hover:underline">Aktiviteter i årshjulet</Link></li>
            <li><Link href="/internkontroll/arkiv" className="text-accent hover:underline">Arkiv og historikk</Link></li>
          </ul>
        </Card>
      </div>
    </>
  );
}
