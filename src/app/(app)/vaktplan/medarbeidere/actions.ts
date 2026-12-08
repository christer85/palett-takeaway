"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/locations";
import { osloDateString } from "@/lib/format";
import { inviteByEmail } from "@/lib/invite";
import { isManagerRole } from "@/lib/roles";

type Result = { ok: boolean; message?: string };

export type EmployeeInput = {
  id?: string;
  first_name: string;
  last_name: string;
  phone: string;
  email: string;
  started_on: string;
  tripletex_no: string;
  employment_type: "fixed" | "hourly";
  position_pct: number;
  hourly_wage_ore: number;
  primary_department: string;
  departments: string[];
  roles: string[];
  groups: string[];
  is_active: boolean;
  give_login: boolean;
  vacation_days: number;
  carried_over_days: number;
};

/** Oppretter eller oppdaterer en medarbeider med avtale, avdelinger, funksjoner, grupper og feriesaldo. */
export async function saveEmployee(v: EmployeeInput): Promise<Result> {
  const { current } = await getAccess();
  if (!current || !isManagerRole(current.role)) return { ok: false, message: "Ingen tilgang." };
  const loc = current.id;
  const supabase = await createClient();

  const phone = v.phone.replace(/\D/g, "");
  const normPhone = phone.length === 8 ? `47${phone}` : phone;
  if (!v.first_name.trim() || !v.last_name.trim()) return { ok: false, message: "Fyll inn fornavn og etternavn." };
  if (normPhone && !/^47\d{8}$/.test(normPhone)) return { ok: false, message: "Ugyldig mobilnummer." };
  if (v.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim())) return { ok: false, message: "Ugyldig e-postadresse." };
  if (!/^\d{1,10}$/.test(v.tripletex_no.trim())) return { ok: false, message: "Tripletex-ansattnummer er påkrevd (bare siffer)." };
  if (!v.departments.length) return { ok: false, message: "Velg minst én avdeling." };
  if (!Number.isInteger(v.hourly_wage_ore) || v.hourly_wage_ore < 0) return { ok: false, message: "Ugyldig timelønn." };

  const row = {
    location_id: loc,
    first_name: v.first_name.trim(),
    last_name: v.last_name.trim(),
    phone: normPhone || null,
    email: v.email.trim() || null,
    started_on: v.started_on || null,
    tripletex_no: v.tripletex_no.trim(),
    is_active: v.is_active,
    ended_on: v.is_active ? null : osloDateString(),
  };
  let id = v.id;
  if (id) {
    const { error } = await supabase.from("employees").update(row).eq("id", id);
    if (error) return { ok: false, message: error.code === "23505" ? "Tripletex-nummeret er allerede i bruk." : "Kunne ikke lagre medarbeideren (har du tilgang til avdelingen?)." };
  } else {
    const { data, error } = await supabase.from("employees").insert(row).select("id").single();
    if (error) return { ok: false, message: error.code === "23505" ? "Tripletex-nummeret er allerede i bruk." : "Kunne ikke opprette medarbeideren." };
    id = data.id;
  }

  // Avdelinger først (de styrer hvem som kan administrere den ansatte)
  await supabase.from("employee_departments").delete().eq("employee_id", id);
  await supabase.from("employee_departments").insert(v.departments.map((d) => ({ employee_id: id!, department_id: d, location_id: loc, is_primary: d === (v.primary_department || v.departments[0]) })));
  await supabase.from("employee_roles").delete().eq("employee_id", id);
  if (v.roles.length) await supabase.from("employee_roles").insert(v.roles.map((r) => ({ employee_id: id!, staff_role_id: r, location_id: loc })));
  await supabase.from("employee_group_members").delete().eq("employee_id", id);
  if (v.groups.length) await supabase.from("employee_group_members").insert(v.groups.map((g) => ({ employee_id: id!, group_id: g, location_id: loc })));

  // Avtale: oppdater gjeldende eller lag ny
  const { data: cur } = await supabase.from("contracts").select("id").eq("employee_id", id).is("valid_to", null).maybeSingle();
  const contract = { staff_role_id: v.roles[0] ?? null, employment_type: v.employment_type, position_pct: v.position_pct, hourly_wage_ore: v.hourly_wage_ore };
  const cErr = cur
    ? (await supabase.from("contracts").update(contract).eq("id", cur.id)).error
    : (await supabase.from("contracts").insert({ ...contract, employee_id: id!, location_id: loc, valid_from: v.started_on || osloDateString() })).error;
  if (cErr) return { ok: false, message: "Medarbeideren er lagret, men avtalen kunne ikke lagres." };

  const year = Number(osloDateString().slice(0, 4));
  await supabase.from("vacation_balances").upsert({ employee_id: id!, year, location_id: loc, entitled_days: v.vacation_days, carried_over_days: v.carried_over_days });

  // Innlogging: gi tilgang som Ansatt og send invitasjon (bare Full tilgang kan gi tilgang)
  let inviteNote = "";
  if (v.give_login && current.role === "full") {
    const email = v.email.trim().toLowerCase();
    if (!email) return { ok: true, message: "Medarbeideren er lagret, men trenger e-postadresse for å få innlogging." };
    const { data: exists } = await supabase.from("user_access").select("id").eq("location_id", loc).eq("email", email).maybeSingle();
    if (!exists) {
      const { error: aErr } = await supabase.from("user_access").insert({ location_id: loc, email, role: "employee" });
      if (!aErr) {
        const inv = await inviteByEmail(email);
        inviteNote = inv.sent ? ` ${inv.message}` : ` Invitasjonen ble ikke sendt: ${inv.message}`;
      }
    }
  }

  revalidatePath("/vaktplan", "layout");
  return { ok: true, message: (v.id ? "Medarbeideren er lagret." : "Medarbeideren er lagt til.") + inviteNote };
}
