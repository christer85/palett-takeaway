"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Mail, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { formatPhone } from "@/lib/format";
import { PageHeader } from "@/components/shell/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { inputClass } from "@/components/forms/Field";
import { addAccess, removeAccess, resendInvite, updateRole } from "./actions";

type Role = "full" | "leader" | "employee" | "kitchen";
type Person = { id: string; phone: string | null; email: string | null; role: Role; active: boolean; me: boolean; name: string | null; isEmployee: boolean; created_at: string };

const ROLE_TEXT: Record<Role, string> = {
  full: "Alt, også butikkinfo, betaling, lønn og tilgang.",
  leader: "Meny, ordrer, statistikk, kunder og vaktplan for egne avdelinger.",
  employee: "Ordrer og kjøkken, egen vaktplan og stempling.",
  kitchen: "Felles innlogging for iPaden på kjøkkenet: bare IK-Mat, Håndbøker og Avvik. Den som registrerer, velger navnet sitt.",
};

export function AccessView({ crumbs, people, canEdit, roleLabels }: { crumbs: string[]; people: Person[]; canEdit: boolean; roleLabels: Record<Role, string> }) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<Role>("employee");
  const [removing, setRemoving] = useState<Person | null>(null);
  const [pending, start] = useTransition();

  const run = (p: Promise<{ ok: boolean; message: string }>, after?: () => void) =>
    start(async () => {
      const r = await p;
      toast(r.message, r.ok ? "ok" : "error");
      if (r.ok) {
        after?.();
        router.refresh();
      }
    });

  const order: Role[] = ["full", "leader", "employee", "kitchen"];
  const sorted = [...people].sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role) || (a.name ?? "~").localeCompare(b.name ?? "~", "nb"));

  return (
    <>
      <PageHeader crumbs={crumbs} actions={canEdit && <Button variant="primary" onClick={() => setAdding(true)}><Plus className="size-4" /> Gi tilgang</Button>} />
      <div className="mx-auto w-full max-w-4xl space-y-6 p-4 sm:p-6 lg:p-8">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {order.map((r) => (
            <Card key={r} className="p-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold">{roleLabels[r]}</p>
                <span className="text-[13px] tabular-nums text-muted">{people.filter((p) => p.role === r).length}</span>
              </div>
              <p className="mt-1 text-[13px] text-muted">{ROLE_TEXT[r]}</p>
            </Card>
          ))}
        </div>

        <Card className="overflow-hidden p-0">
          <ul className="divide-y divide-line">
            {sorted.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="flex size-9 items-center justify-center rounded-full bg-card-muted text-sm font-medium text-muted">
                  {(p.name ?? "?").slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    {p.name ?? "Uten navn"}
                    {p.me && <Badge tone="off">Deg</Badge>}
                    {!p.active && <Badge tone="warn">Invitert – ikke logget inn ennå</Badge>}
                  </p>
                  <p className="text-[13px] text-muted">{p.email ?? formatPhone(p.phone)}{p.isEmployee && " · medarbeider"}</p>
                </div>
                {canEdit && !p.me ? (
                  <>
                    {p.email && (
                      <Button variant="ghost" className="px-2 text-[13px] text-muted hover:text-ink" disabled={pending} onClick={() => run(resendInvite(p.id))} title={p.active ? "Send lenke for å lage nytt passord" : "Send invitasjonen på nytt"}>
                        <Mail className="size-4" /> {p.active ? "Nytt passord" : "Send invitasjon"}
                      </Button>
                    )}
                    <select aria-label={`Rolle for ${p.name ?? p.email ?? p.phone}`} className={cn(inputClass, "h-9 w-40 text-[13px]")} value={p.role} disabled={pending}
                      onChange={(e) => run(updateRole(p.id, e.target.value as Role))}>
                      {order.map((r) => <option key={r} value={r}>{roleLabels[r]}</option>)}
                    </select>
                    <Button variant="ghost" aria-label="Fjern tilgang" className="px-2 text-muted hover:text-crit-fg" onClick={() => setRemoving(p)}><Trash2 className="size-4" /></Button>
                  </>
                ) : (
                  <Badge tone={p.role === "full" ? "ok" : "off"}>{roleLabels[p.role]}</Badge>
                )}
              </li>
            ))}
          </ul>
        </Card>
        <p className="flex items-start gap-2 text-[13px] text-muted">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" />
          Tilgang gis på e-postadresse, og personen får en invitasjon på e-post med lenke for å lage passord. Ingen kan lage bruker selv. Ledere styrer vaktplan for avdelingene de er satt som leder for under Vaktplan → Innstillinger.
        </p>
      </div>

      <Modal open={adding} onClose={() => setAdding(false)} title="Gi tilgang">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(addAccess(phone, role), () => {
              setAdding(false);
              setPhone("");
              setRole("employee");
            });
          }}
          className="space-y-4"
        >
          <div>
            <label htmlFor="a-phone" className="mb-1.5 block text-sm font-medium">E-postadresse</label>
            <input id="a-phone" type="email" autoFocus className={inputClass} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="navn@firma.no" />
            <p className="mt-1 text-[13px] text-muted">Personen får en invitasjon på e-post og lager passord via lenken.</p>
          </div>
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium">Rolle</legend>
            <div className="space-y-2">
              {order.map((r) => (
                <label key={r} className="flex cursor-pointer gap-3 rounded-xl border border-line p-3 has-[:checked]:border-accent">
                  <input type="radio" name="role" className="mt-1 accent-[var(--accent)]" checked={role === r} onChange={() => setRole(r)} />
                  <span>
                    <span className="block text-sm font-medium">{roleLabels[r]}</span>
                    <span className="block text-[13px] text-muted">{ROLE_TEXT[r]}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex justify-end gap-2">
            <Button type="button" onClick={() => setAdding(false)}>Avbryt</Button>
            <Button type="submit" variant="primary" disabled={pending || !phone.trim()}>{pending && <Loader2 className="size-4 animate-spin" />} Gi tilgang</Button>
          </div>
        </form>
      </Modal>

      <Modal open={!!removing} onClose={() => setRemoving(null)} title="Fjerne tilgang?">
        <p className="text-sm text-muted">{removing?.name ?? removing?.email ?? formatPhone(removing?.phone)} kan ikke lenger logge inn på dette stedet. Medarbeiderdata og historikk beholdes.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={() => setRemoving(null)}>Avbryt</Button>
          <Button variant="primary" className="bg-crit-fg hover:bg-crit-fg/90" disabled={pending} onClick={() => removing && run(removeAccess(removing.id), () => setRemoving(null))}>Fjern</Button>
        </div>
      </Modal>
    </>
  );
}
