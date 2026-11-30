// Felles for Lager-modulen: enheter, bestillingsmåter, ukedager og norsk tallformat.

export const UNITS = [
  { value: "stk", label: "stk" },
  { value: "kg", label: "kg" },
  { value: "liter", label: "liter" },
  { value: "g", label: "g" },
  { value: "pakke", label: "pakke" },
] as const;
export type StockUnit = (typeof UNITS)[number]["value"];

export const ORDER_METHODS = [
  { value: "epost", label: "E-post" },
  { value: "portal", label: "Nettportal" },
  { value: "telefon", label: "Telefon" },
  { value: "edi", label: "EDI / annet" },
] as const;
export type OrderMethod = (typeof ORDER_METHODS)[number]["value"];
export const ORDER_METHOD_LABEL = Object.fromEntries(ORDER_METHODS.map((m) => [m.value, m.label])) as Record<OrderMethod, string>;

/** Ukedag 1 = mandag … 7 = søndag */
export const WEEKDAYS = ["mandag", "tirsdag", "onsdag", "torsdag", "fredag", "lørdag", "søndag"] as const;
export const WEEKDAYS_SHORT = ["man", "tir", "ons", "tor", "fre", "lør", "søn"] as const;

export const MOVEMENT_TYPES = [
  { value: "mottak", label: "Varemottak" },
  { value: "telling", label: "Varetelling" },
  { value: "svinn", label: "Svinn" },
  { value: "intern", label: "Intern bruk" },
  { value: "salg", label: "Salg/ordre" },
] as const;
export type MovementType = (typeof MOVEMENT_TYPES)[number]["value"];
export const MOVEMENT_LABEL = Object.fromEntries(MOVEMENT_TYPES.map((m) => [m.value, m.label])) as Record<MovementType, string>;

const nf = new Intl.NumberFormat("nb-NO", { maximumFractionDigits: 3 });
/** 1234,5 → «1 234,5» */
export function formatQty(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "–";
  return nf.format(Math.round(n * 1000) / 1000);
}

/** «1 234,5» / «1234.5» / «12» → tall, ellers null. Tom streng → null. */
export function parseNum(input: string | number | null | undefined): number | null {
  if (input === null || input === undefined) return null;
  if (typeof input === "number") return Number.isFinite(input) ? input : null;
  const s = input.replace(/\s| /g, "").replace(/kr$/i, "");
  if (!s) return null;
  // «1.234,50» → 1234.50 ; «1,5» → 1.5 ; «1.5» → 1.5
  const normalized = s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s;
  if (!/^-?\d+(\.\d+)?$/.test(normalized)) return null;
  return Number(normalized);
}

/** Tall til tekstfelt med komma: 1.5 → «1,5» */
export function numToInput(n: number | null | undefined): string {
  if (n === null || n === undefined) return "";
  return String(Math.round(n * 1000) / 1000).replace(".", ",");
}

/** «kartong (12 stk)» */
export function orderUnitText(item: { order_unit_name: string; order_unit_factor: number; base_unit: string }) {
  if (item.order_unit_factor === 1 && item.order_unit_name === item.base_unit) return item.base_unit;
  return `${item.order_unit_name} (${formatQty(item.order_unit_factor)} ${item.base_unit})`;
}

export type DeliverySlot = { order_weekday: number; order_cutoff: string; delivery_weekday: number };

/** «Bestill innen kl. 12 tirsdag → levering torsdag» */
export function slotText(s: DeliverySlot) {
  return `Bestill innen kl. ${s.order_cutoff.slice(0, 5)} ${WEEKDAYS[s.order_weekday - 1]} → levering ${WEEKDAYS[s.delivery_weekday - 1]}`;
}

/**
 * Neste bestillingsfrist ut fra leveringsdagene. Regnes i norsk tid.
 * Returnerer frist (Date) og leveringsdato (yyyy-mm-dd), eller null hvis leverandøren ikke har faste dager.
 */
export function nextDeadline(slots: DeliverySlot[], now = new Date()): { deadline: Date; deliveryDate: string; slot: DeliverySlot } | null {
  if (!slots.length) return null;
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Oslo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short", hourCycle: "h23" })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  const isoDow = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(parts.weekday) + 1;
  const nowMin = Number(parts.hour) * 60 + Number(parts.minute);
  const today = `${parts.year}-${parts.month}-${parts.day}`;
  let best: { days: number; slot: DeliverySlot } | null = null;
  for (const s of slots) {
    const [h, m] = s.order_cutoff.split(":").map(Number);
    let days = (s.order_weekday - isoDow + 7) % 7;
    if (days === 0 && nowMin >= h * 60 + m) days = 7;
    if (!best || days < best.days || (days === best.days && s.order_cutoff < best.slot.order_cutoff)) best = { days, slot: s };
  }
  if (!best) return null;
  const addDays = (iso: string, n: number) => {
    const d = new Date(`${iso}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };
  const orderDate = addDays(today, best.days);
  const deliveryDate = addDays(orderDate, (best.slot.delivery_weekday - best.slot.order_weekday + 7) % 7 || 7);
  // Frist som tidspunkt: lokal tid i Oslo → finn riktig UTC ved å prøve begge mulige forskyvninger
  const [h, m] = best.slot.order_cutoff.split(":").map(Number);
  let deadline = new Date(`${orderDate}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00+01:00`);
  const check = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Oslo", hour: "2-digit", hourCycle: "h23" }).format(deadline);
  if (Number(check) !== h) deadline = new Date(`${orderDate}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00+02:00`);
  return { deadline, deliveryDate, slot: best.slot };
}

/** «i dag kl. 12:00», «i morgen kl. 12:00», «tirsdag 08.12. kl. 12:00» */
export function deadlineText(d: Date, now = new Date()) {
  const day = (x: Date) => x.toLocaleDateString("sv-SE", { timeZone: "Europe/Oslo" });
  const time = d.toLocaleTimeString("nb-NO", { timeZone: "Europe/Oslo", hour: "2-digit", minute: "2-digit" });
  const tomorrow = new Date(now.getTime() + 86400000);
  if (day(d) === day(now)) return `i dag kl. ${time}`;
  if (day(d) === day(tomorrow)) return `i morgen kl. ${time}`;
  const wd = d.toLocaleDateString("nb-NO", { timeZone: "Europe/Oslo", weekday: "long" });
  const dm = d.toLocaleDateString("nb-NO", { timeZone: "Europe/Oslo", day: "2-digit", month: "2-digit" });
  return `${wd} ${dm} kl. ${time}`;
}

export const PO_STATUS: Record<string, { label: string; tone: "off" | "warn" | "ok" | "crit" }> = {
  utkast: { label: "Utkast", tone: "off" },
  sendt: { label: "Sendt", tone: "warn" },
  delvis_mottatt: { label: "Delvis mottatt", tone: "warn" },
  mottatt: { label: "Mottatt", tone: "ok" },
  kansellert: { label: "Kansellert", tone: "crit" },
};

/** dd.mm.åååå fra yyyy-mm-dd */
export function dateNo(iso: string | null | undefined) {
  if (!iso) return "";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}.${m}.${y}`;
}

type OrderTextInput = {
  number: number;
  expected_date: string | null;
  note: string | null;
  supplier: { name: string; contact_name: string | null; customer_number: string | null };
  location: { name: string; street: string | null; postal_code: string | null; city: string | null; phone: string | null };
  lines: { name: string; supplier_article_no: string | null; article_no: string | null; qty: number; order_unit_name: string }[];
  sender: string;
};

/** Ferdig e-post til leverandøren (emne og tekst). */
export function orderEmail(o: OrderTextInput) {
  const subject = `Bestilling #${o.number} fra Palett ${o.location.name}${o.supplier.customer_number ? ` – kundenr. ${o.supplier.customer_number}` : ""}`;
  const width = Math.max(8, ...o.lines.map((l) => (l.supplier_article_no ?? "").length));
  const lines = o.lines.map((l) => `${(l.supplier_article_no ?? "–").padEnd(width)}  ${formatQty(l.qty)} ${l.order_unit_name}  ${l.name}`).join("\n");
  const address = [o.location.street, [o.location.postal_code, o.location.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const body = [
    `Hei${o.supplier.contact_name ? ` ${o.supplier.contact_name.split(" ")[0]}` : ""},`,
    "",
    `Vi ønsker å bestille følgende${o.expected_date ? ` til levering ${dateNo(o.expected_date)}` : ""}:`,
    "",
    `${"Art.nr".padEnd(width)}  Antall  Vare`,
    lines,
    "",
    o.supplier.customer_number ? `Kundenummer: ${o.supplier.customer_number}` : null,
    `Vår bestilling: #${o.number}`,
    address ? `Leveringsadresse: Palett ${o.location.name}, ${address}` : null,
    o.note ? `\nMerknad: ${o.note}` : null,
    "",
    "Gi gjerne beskjed hvis noe ikke kan leveres.",
    "",
    "Med vennlig hilsen",
    o.sender,
    `Palett ${o.location.name}`,
    o.location.phone ? `Tlf. ${o.location.phone}` : null,
  ]
    .filter((x) => x !== null)
    .join("\n");
  return { subject, body };
}

/** Liste til nettportal: «art.nr <tab> antall» per linje. */
export function portalList(lines: { supplier_article_no: string | null; article_no: string | null; qty: number; name: string }[]) {
  return lines.map((l) => `${l.supplier_article_no ?? l.article_no ?? l.name}\t${formatQty(l.qty)}`).join("\n");
}
