"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { Field, FormMessage } from "@/components/forms/Field";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { formatOrgNumber } from "@/lib/format";
import { saveStore, type FormState } from "./actions";

type Props = {
  canEdit: boolean;
  lang: "nb" | "en";
  values: {
    name: string;
    web_url: string | null;
    street: string | null;
    postal_code: string | null;
    city: string | null;
    phone: string | null;
    email: string | null;
    company_name: string | null;
    org_number: string | null;
  };
};

export function StoreForm({ canEdit, lang, values }: Props) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveStore, { ok: null });
  const e = state.errors ?? {};
  const nb = lang === "nb";
  const dis = !canEdit || pending;
  const dv = (k: keyof Props["values"]) => state.values?.[k] ?? values[k] ?? "";

  return (
    <form action={action} noValidate>
      <Card className="space-y-8">
        <section>
          <CardTitle>{nb ? "Butikk" : "Store"}</CardTitle>
          <p className="mt-1 text-sm text-muted">{nb ? "Slik vises stedet for gjestene." : "How the location appears to guests."}</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label={nb ? "Navn" : "Name"} name="name" defaultValue={dv("name")} error={e.name} disabled={dis} required maxLength={80} />
            <Field label={nb ? "Nettadresse" : "Website"} name="web_url" defaultValue={dv("web_url")} error={e.web_url} disabled={dis} placeholder="https://palett.no" inputMode="url" />
          </div>
        </section>

        <section>
          <h3 className="text-sm font-semibold text-ink">{nb ? "Adresse" : "Address"}</h3>
          <div className="mt-3 grid gap-4 sm:grid-cols-[1fr_120px_1fr]">
            <Field label={nb ? "Gateadresse" : "Street"} name="street" defaultValue={dv("street")} error={e.street} disabled={dis} autoComplete="street-address" />
            <Field label={nb ? "Postnr." : "Postcode"} name="postal_code" defaultValue={dv("postal_code")} error={e.postal_code} disabled={dis} inputMode="numeric" maxLength={4} />
            <Field label={nb ? "Sted" : "City"} name="city" defaultValue={dv("city")} error={e.city} disabled={dis} />
          </div>
        </section>

        <section>
          <h3 className="text-sm font-semibold text-ink">{nb ? "Kontakt" : "Contact"}</h3>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <Field label={nb ? "Telefon" : "Phone"} name="phone" type="tel" defaultValue={dv("phone")} error={e.phone} disabled={dis} />
            <Field label={nb ? "E-post" : "Email"} name="email" type="email" defaultValue={dv("email")} error={e.email} disabled={dis} />
          </div>
        </section>

        <section id="selskap" className="scroll-mt-6">
          <h3 className="text-sm font-semibold text-ink">{nb ? "Selskap" : "Company"}</h3>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <Field label={nb ? "Selskapsnavn" : "Company name"} name="company_name" defaultValue={dv("company_name")} error={e.company_name} disabled={dis} />
            <Field
              label={nb ? "Organisasjonsnummer" : "Organisation number"}
              name="org_number"
              defaultValue={state.values ? state.values.org_number : formatOrgNumber(values.org_number)}
              error={e.org_number}
              disabled={dis}
              inputMode="numeric"
              placeholder="123 456 789"
              hint={nb ? "9 siffer, står i Brønnøysundregistrene." : "9 digits, from the Brønnøysund Register."}
            />
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line pt-5">
          <FormMessage ok={state.ok} message={state.message} />
          {!canEdit && <p className="mr-auto text-sm text-muted">{nb ? "Bare brukere med full tilgang kan endre dette." : "Only users with full access can change this."}</p>}
          <Button type="submit" variant="primary" disabled={dis}>
            {pending && <Loader2 className="size-4 animate-spin" />}
            {nb ? "Lagre" : "Save"}
          </Button>
        </div>
      </Card>
    </form>
  );
}
