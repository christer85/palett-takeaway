"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { IdCard, KeyRound, Loader2, LogOut, MapPin, ShieldCheck, Smartphone } from "lucide-react";
import { InstallApp } from "@/components/shell/InstallApp";
import { ikDateTime } from "@/lib/ik";
import { formatPhone } from "@/lib/format";
import { PageHeader } from "@/components/shell/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { toast } from "@/components/ui/Toast";
import { inputClass } from "@/components/forms/Field";
import { saveMyName, signOutEverywhere } from "./actions";
import { setPassword } from "@/app/(auth)/sett-passord/actions";
import { PasswordFields } from "@/components/forms/PasswordFields";
import { passwordProblem } from "@/lib/password";

type Role = "full" | "leader" | "employee" | "kitchen";
const PROVIDER: Record<string, string> = { email: "E-post og passord (kode ved behov)", phone: "Mobilnummer" };

export function ProfileView(props: {
  crumbs: string[];
  name: string;
  email: string;
  phone: string;
  providers: string[];
  lastSignIn: string | null;
  accessLabels: Record<Role, string>;
  locations: { id: string; name: string; role: Role }[];
  employees: { id: string; name: string; location: string; departments: string[] }[];
}) {
  const router = useRouter();
  const [name, setName] = useState(props.name);
  const [confirm, setConfirm] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const [pw, setPw] = useState({ password: "", repeat: "", error: null as string | null });
  const [pending, start] = useTransition();
  const suggestion = !props.name && props.employees[0]?.name;

  return (
    <>
      <PageHeader crumbs={props.crumbs} />
      <div className="mx-auto w-full max-w-2xl space-y-6 p-4 sm:p-6 lg:p-8">
        <Card>
          <CardTitle>Navn</CardTitle>
          <p className="mt-0.5 text-sm text-muted">Vises i menyen, i historikken på avvik og der du har registrert noe.</p>
          <form className="mt-4 flex flex-col gap-2 sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault();
              start(async () => {
                const r = await saveMyName(name);
                toast(r.message, r.ok ? "ok" : "error");
                if (r.ok) router.refresh();
              });
            }}>
            <input aria-label="Navn" className={inputClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder={suggestion || "Fornavn Etternavn"} autoComplete="name" />
            <Button type="submit" variant="primary" disabled={pending || name.trim() === props.name}>{pending && <Loader2 className="size-4 animate-spin" />} Lagre</Button>
          </form>
          {suggestion && (
            <button type="button" className="mt-2 text-[13px] text-accent hover:underline" onClick={() => setName(suggestion)}>
              Bruk navnet fra medarbeiderkortet: {suggestion}
            </button>
          )}
        </Card>

        <Card>
          <CardTitle>Innlogging</CardTitle>
          <dl className="mt-4 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
            <div><dt className="text-[12px] text-muted">E-post</dt><dd>{props.email || "–"}</dd></div>
            <div><dt className="text-[12px] text-muted">Mobil</dt><dd>{formatPhone(props.phone) || "–"}</dd></div>
            <div><dt className="text-[12px] text-muted">Logger inn med</dt><dd>{props.providers.map((p) => PROVIDER[p] ?? p).join(", ") || "–"}</dd></div>
            <div><dt className="text-[12px] text-muted">Sist logget inn</dt><dd>{ikDateTime(props.lastSignIn)}</dd></div>
          </dl>
          <p className="mt-4 text-[13px] text-muted">
            E-postadressen styrer hvilken tilgang du har. Skal den byttes, må en med full tilgang gi tilgang til den nye adressen under Innstillinger → Tilgang.
          </p>
        </Card>

        <Card>
          <CardTitle className="flex items-center gap-2"><ShieldCheck className="size-4 text-muted" /> Tilgang</CardTitle>
          <ul className="mt-3 divide-y divide-line">
            {props.locations.map((l) => (
              <li key={l.id} className="flex items-center gap-3 py-2.5 text-sm">
                <MapPin className="size-4 text-muted" />
                <span className="flex-1">{l.name}</span>
                <Badge tone={l.role === "full" ? "ok" : "off"}>{props.accessLabels[l.role]}</Badge>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <CardTitle className="flex items-center gap-2"><IdCard className="size-4 text-muted" /> Medarbeiderkort</CardTitle>
          {props.employees.length === 0 ? (
            <p className="mt-2 text-sm text-muted">
              Du er ikke registrert som medarbeider. Det trengs bare hvis du har vakter, stempler eller skal stå som ansvarlig i internkontrollen.
              En med full tilgang kan legge deg til under Vaktplan → Medarbeidere med e-postadressen din.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {props.employees.map((e) => (
                <li key={e.id} className="py-2.5 text-sm">
                  <p className="font-medium">{e.name}</p>
                  <p className="text-[13px] text-muted">{[e.location, ...e.departments].filter(Boolean).join(" · ")}</p>
                </li>
              ))}
              <li className="pt-3"><Link href="/min" className="text-sm text-accent hover:underline">Til Min side (vakter, stempling og fravær)</Link></li>
            </ul>
          )}
        </Card>

        <Card>
          <CardTitle className="flex items-center gap-2"><Smartphone className="size-4 text-muted" /> App og varsler</CardTitle>
          <p className="mt-0.5 mb-4 text-sm text-muted">Installer Palett på telefon, iPad eller PC, og velg hvilke varsler du vil ha.</p>
          <InstallApp />
          <Link href="/varsler?fane=innstillinger" className="mt-4 inline-block text-sm text-accent hover:underline">Varselinnstillinger og push på denne enheten</Link>
        </Card>

        <Card>
          <CardTitle>Sikkerhet</CardTitle>
          <p className="mt-0.5 text-sm text-muted">Bytt passord jevnlig, og alltid hvis noen andre kan ha sett det. Har du mistet telefonen eller logget inn på en annen maskin? Logg ut overalt.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={() => { setPw({ password: "", repeat: "", error: null }); setPwOpen(true); }}><KeyRound className="size-4" /> Bytt passord</Button>
            <Button onClick={() => setConfirm(true)}><LogOut className="size-4" /> Logg ut på alle enheter</Button>
          </div>
        </Card>
      </div>

      <Modal open={pwOpen} onClose={() => setPwOpen(false)} title="Bytt passord">
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            const problem = pw.password !== pw.repeat ? "Passordene er ikke like." : passwordProblem(pw.password, props.email);
            if (problem) return setPw({ ...pw, error: problem });
            start(async () => {
              const r = await setPassword(pw.password, pw.repeat);
              if (!r.ok) return setPw((s) => ({ ...s, error: r.message ?? "Kunne ikke lagre passordet." }));
              setPwOpen(false);
              toast("Passordet er byttet.");
            });
          }}
        >
          <input type="email" name="username" autoComplete="username" value={props.email} readOnly hidden />
          <PasswordFields
            password={pw.password}
            repeat={pw.repeat}
            onPassword={(v) => setPw({ ...pw, password: v, error: null })}
            onRepeat={(v) => setPw({ ...pw, repeat: v, error: null })}
            disabled={pending}
          />
          {pw.error && <p role="alert" className="mt-3 text-sm text-crit-fg">{pw.error}</p>}
          <div className="mt-5 flex justify-end gap-2">
            <Button type="button" onClick={() => setPwOpen(false)}>Avbryt</Button>
            <Button type="submit" variant="primary" disabled={pending}>
              {pending && <Loader2 className="size-4 animate-spin" />}
              Lagre passord
            </Button>
          </div>
        </form>
      </Modal>

      <Modal open={confirm} onClose={() => setConfirm(false)} title="Logge ut overalt?">
        <p className="text-sm text-muted">Du blir logget ut her og på alle andre enheter.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={() => setConfirm(false)}>Avbryt</Button>
          <Button variant="primary" disabled={pending}
            onClick={() => start(async () => {
              const r = await signOutEverywhere();
              if (!r.ok) return toast(r.message, "error");
              window.location.assign("/logg-inn");
            })}>Logg ut overalt</Button>
        </div>
      </Modal>
    </>
  );
}
