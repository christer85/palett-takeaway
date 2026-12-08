// Varseltyper som brukeren kan slå av og på
export const NOTIFICATION_KINDS = [
  { kind: "temp_out_of_range", label: "Temperatur utenfor grensen", text: "Med én gang en måling er for høy eller for lav.", managerHint: true },
  { kind: "temp_missing", label: "Temperatur ikke logget", text: "Daglig, når kjøl eller frys ikke er logget i dag.", managerHint: true },
  { kind: "deviation_new", label: "Nye avvik", text: "Alvorlige avvik, og når du blir satt som ansvarlig.", managerHint: false },
  { kind: "deviation_overdue", label: "Avvik over frist", text: "Daglig, når avvik har passert fristen.", managerHint: false },
  { kind: "wheel_due", label: "Årshjul", text: "Oppgaver som forfaller, er forfalt, og påminnelser før frist.", managerHint: false },
  { kind: "cert_expiring", label: "Kurs og sertifikater", text: "30 dager før de går ut, og når de har gått ut.", managerHint: false },
  { kind: "vaktplan", label: "Vaktplan", text: "Ny vaktplan, vaktbytter og svar på forespørsler.", managerHint: false },
  { kind: "sjekkliste", label: "Åpning og stenging", text: "Når åpnings- eller stengelisten ikke er tatt én time etter første eller siste vakt.", managerHint: true },
] as const;

export type NotificationKind = (typeof NOTIFICATION_KINDS)[number]["kind"];
export const KIND_LABEL = Object.fromEntries(NOTIFICATION_KINDS.map((k) => [k.kind, k.label])) as Record<NotificationKind, string>;

/** «nå», «12 min», «3 t», «i går», ellers dd.mm.åååå (norsk tid) */
export function timeAgo(iso: string, now: number): string {
  const diff = Math.max(0, now - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "nå";
  if (diff < 3600) return `${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} t`;
  const fmt = (d: Date) => d.toLocaleDateString("nb-NO", { timeZone: "Europe/Oslo", day: "2-digit", month: "2-digit", year: "numeric" });
  const yesterday = new Date(now - 86400000);
  if (fmt(new Date(iso)) === fmt(yesterday)) return "i går";
  return fmt(new Date(iso));
}

export type NotificationRow = { id: string; kind: string; title: string; body: string; url: string | null; created_at: string; read_at: string | null };
export const NOTIFICATION_FIELDS = "id, kind, title, body, url, created_at, read_at" as const;
