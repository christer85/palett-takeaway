"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/locations";
import { isValidOrgNumber } from "@/lib/format";
import { isManagerRole } from "@/lib/roles";

export type FormState = { ok: boolean | null; message?: string; errors?: Record<string, string>; values?: Record<string, string> };

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const orNull = (v: string) => (v === "" ? null : v);

export async function saveStore(_prev: FormState, fd: FormData): Promise<FormState> {
  const { current } = await getAccess();
  if (!current || current.role !== "full") return { ok: false, message: "Bare brukere med full tilgang kan endre butikken." };

  const v = {
    name: str(fd, "name"),
    web_url: str(fd, "web_url"),
    street: str(fd, "street"),
    postal_code: str(fd, "postal_code"),
    city: str(fd, "city"),
    phone: str(fd, "phone"),
    email: str(fd, "email"),
    company_name: str(fd, "company_name"),
    org_number: str(fd, "org_number").replace(/\s/g, ""),
  };

  const errors: Record<string, string> = {};
  if (!v.name) errors.name = "Skriv inn et navn.";
  else if (v.name.length > 80) errors.name = "Navnet kan ha maks 80 tegn.";
  if (v.web_url) {
    if (!/^https?:\/\//i.test(v.web_url)) v.web_url = `https://${v.web_url}`;
    try {
      new URL(v.web_url);
    } catch {
      errors.web_url = "Skriv inn en gyldig nettadresse.";
    }
  }
  if (v.postal_code && !/^\d{4}$/.test(v.postal_code)) errors.postal_code = "Postnummer har 4 siffer.";
  if (v.phone && !/^\+?[\d\s]{8,15}$/.test(v.phone)) errors.phone = "Skriv inn et gyldig telefonnummer.";
  if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) errors.email = "Skriv inn en gyldig e-postadresse.";
  if (v.org_number && !isValidOrgNumber(v.org_number)) errors.org_number = "Organisasjonsnummeret er ikke gyldig (9 siffer).";
  // values sendes tilbake så skjemaet beholder det brukeren skrev
  if (Object.keys(errors).length) return { ok: false, message: "Rett feltene som er markert.", errors, values: v };

  const supabase = await createClient();
  const loc = await supabase
    .from("locations")
    .update({
      name: v.name,
      web_url: orNull(v.web_url),
      street: orNull(v.street),
      postal_code: orNull(v.postal_code),
      city: orNull(v.city),
      phone: orNull(v.phone),
      email: orNull(v.email),
    })
    .eq("id", current.id);
  if (loc.error) return { ok: false, message: "Kunne ikke lagre. Prøv igjen." };

  const set = await supabase
    .from("settings")
    .upsert({ location_id: current.id, company_name: orNull(v.company_name), org_number: orNull(v.org_number) });
  if (set.error) return { ok: false, message: "Kunne ikke lagre selskapsinformasjonen. Prøv igjen." };

  revalidatePath("/", "layout");
  return { ok: true, message: "Lagret." };
}

export async function saveHours(_prev: FormState, fd: FormData): Promise<FormState> {
  const { current } = await getAccess();
  if (!current || !isManagerRole(current.role)) return { ok: false, message: "Du har ikke tilgang til å endre åpningstidene." };

  const errors: Record<string, string> = {};
  const rows = [1, 2, 3, 4, 5, 6, 7].map((wd) => {
    const open = fd.get(`open_${wd}`) === "on";
    const opens = str(fd, `opens_${wd}`);
    const closes = str(fd, `closes_${wd}`);
    if (open) {
      if (!/^\d{2}:\d{2}$/.test(opens) || !/^\d{2}:\d{2}$/.test(closes)) errors[`day_${wd}`] = "Fyll inn åpner og stenger.";
      else if (opens === closes) errors[`day_${wd}`] = "Åpner og stenger kan ikke være likt.";
    }
    return {
      location_id: current.id,
      weekday: wd,
      is_closed: !open,
      opens_at: open ? opens : null,
      closes_at: open ? closes : null,
    };
  });
  if (Object.keys(errors).length) return { ok: false, message: "Rett dagene som er markert.", errors };

  const supabase = await createClient();
  const { error } = await supabase.from("opening_hours").upsert(rows, { onConflict: "location_id,weekday" });
  if (error) return { ok: false, message: "Kunne ikke lagre åpningstidene. Prøv igjen." };

  revalidatePath("/", "layout");
  return { ok: true, message: "Åpningstidene er lagret." };
}

export async function setLogo(path: string | null): Promise<FormState> {
  const { current } = await getAccess();
  if (!current || current.role !== "full") return { ok: false, message: "Bare brukere med full tilgang kan endre logoen." };
  if (path !== null && !path.startsWith(`${current.id}/`)) return { ok: false, message: "Ugyldig fil." };

  const supabase = await createClient();
  const url = path ? supabase.storage.from("logos").getPublicUrl(path).data.publicUrl : null;
  const { error } = await supabase.from("locations").update({ logo_url: url }).eq("id", current.id);
  if (error) return { ok: false, message: "Kunne ikke lagre logoen." };

  revalidatePath("/", "layout");
  return { ok: true, message: path ? "Logoen er lastet opp." : "Logoen er fjernet." };
}
