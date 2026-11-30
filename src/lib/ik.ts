// Internkontroll: felles tekster, farger og formater (brukes både på server og klient)
import type { Database } from "@/lib/supabase/database.types";
import type { Tone } from "@/components/ui/Badge";

type E = Database["public"]["Enums"];
export type IkCategory = E["ik_category"];
export type IkSeverity = E["ik_severity"];
export type IkStatus = E["ik_deviation_status"];
export type IkSource = E["ik_deviation_source"];

export const CATEGORY: Record<IkCategory, string> = {
  hms: "HMS",
  mattrygghet: "Mattrygghet",
  miljo: "Miljø",
  kunde: "Kunde",
};
export const CATEGORY_HINT: Record<IkCategory, string> = {
  hms: "Skade, ulykke, nesten-ulykke, arbeidsmiljø",
  mattrygghet: "Temperatur, allergener, hygiene, varer",
  miljo: "Avfall, utslipp, energi",
  kunde: "Klage, feil i bestilling, sykdom etter måltid",
};

export const SEVERITY: Record<IkSeverity, { label: string; tone: Tone; rank: number }> = {
  lav: { label: "Lav", tone: "off", rank: 1 },
  middels: { label: "Middels", tone: "warn", rank: 2 },
  hoy: { label: "Høy", tone: "crit", rank: 3 },
  kritisk: { label: "Kritisk", tone: "crit", rank: 4 },
};

export const STATUS: Record<IkStatus, { label: string; tone: Tone }> = {
  apen: { label: "Åpen", tone: "warn" },
  under_behandling: { label: "Under behandling", tone: "warn" },
  lukket: { label: "Lukket", tone: "ok" },
};

export const SOURCE: Record<IkSource, string> = {
  manuell: "Registrert manuelt",
  temperatur: "Fra temperaturlogg",
  varemottak: "Fra varemottak",
};

/** «AV-2026-007» */
export const deviationNo = (year: number, number: number) => `AV-${year}-${String(number).padStart(3, "0")}`;

const TZ = "Europe/Oslo";
/** dd.mm.åååå (Oslo) */
export function ikDate(value: string | Date | null | undefined): string {
  if (!value) return "–";
  const d = typeof value === "string" ? (value.length === 10 ? new Date(`${value}T12:00:00Z`) : new Date(value)) : value;
  return new Intl.DateTimeFormat("nb-NO", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: TZ }).format(d);
}
/** dd.mm.åååå kl. 14:05 (Oslo) */
export function ikDateTime(value: string | null | undefined): string {
  if (!value) return "–";
  const d = new Date(value);
  const time = new Intl.DateTimeFormat("nb-NO", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: TZ }).format(d);
  return `${ikDate(d)} kl. ${time}`;
}

/** Til <input type="datetime-local"> i Oslo-tid: «2026-11-30T14:05» */
export function toLocalInput(d: Date = new Date()): string {
  const p = new Intl.DateTimeFormat("sv-SE", {
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: TZ,
  }).format(d);
  return p.replace(" ", "T");
}

/** Fra datetime-local (Oslo) til ISO med riktig tidssone */
export function fromLocalInput(value: string): string {
  const [date, time] = value.split("T");
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  // Finn Oslo-forskyvningen for det aktuelle tidspunktet
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const offset = (dt: number) => {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
      .formatToParts(new Date(dt))
      .reduce<Record<string, number>>((a, p) => (p.type !== "literal" ? { ...a, [p.type]: Number(p.value) } : a), {});
    return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute) - dt;
  };
  return new Date(guess - offset(guess - offset(guess))).toISOString();
}

export function isOverdue(due: string | null, status: IkStatus, today: string) {
  return !!due && status !== "lukket" && due < today;
}

// Risiko ---------------------------------------------------------------------------
export type IkRiskLevel = E["ik_risk_level"];
export const RISK: Record<IkRiskLevel, { label: string; tone: Tone; cell: string }> = {
  lav: { label: "Lav", tone: "ok", cell: "bg-ok-bg text-ok-fg" },
  middels: { label: "Middels", tone: "warn", cell: "bg-warn-bg text-warn-fg" },
  hoy: { label: "Høy", tone: "crit", cell: "bg-crit-bg text-crit-fg" },
};
/** Samme regel som i databasen: 1–4 lav, 5–9 middels, 10–25 høy */
export const riskLevel = (score: number): IkRiskLevel => (score >= 10 ? "hoy" : score >= 5 ? "middels" : "lav");
export const PROBABILITY = ["", "Svært lite sannsynlig", "Lite sannsynlig", "Mulig", "Sannsynlig", "Svært sannsynlig"];
export const CONSEQUENCE = ["", "Ubetydelig", "Liten", "Moderat", "Alvorlig", "Svært alvorlig"];

export const HANDBOOK_CATEGORY: Record<string, string> = { hms: "HMS", ikmat: "IK-Mat", personal: "Personal", annet: "Annet" };
