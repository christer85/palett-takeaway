// Felles tekster og beregninger for ordrer (brukes både på server og klient)
import type { Database } from "@/lib/supabase/database.types";
import type { Tone } from "@/components/ui/Badge";

export type OrderStatus = Database["public"]["Enums"]["order_status"];
export type SalesChannel = Database["public"]["Enums"]["sales_channel"];
export type DeliveryType = Database["public"]["Enums"]["delivery_type"];

export const CHANNEL_LABEL: Record<SalesChannel, string> = {
  pos: "Kasse",
  kiosk: "Kiosk",
  web: "Nett og app",
  wolt: "Wolt",
  foodora: "Foodora",
  invoice: "Faktura",
};

export const DELIVERY_LABEL: Record<DeliveryType, string> = { pickup: "Henting", delivery: "Levering", eat_in: "Spis her" };

export const STATUS: Record<OrderStatus, { label: string; tone: Tone }> = {
  new: { label: "Ny", tone: "warn" },
  in_progress: { label: "I arbeid", tone: "warn" },
  ready: { label: "Klar", tone: "ok" },
  completed: { label: "Fullført", tone: "off" },
  cancelled: { label: "Kansellert", tone: "crit" },
};

/** Neste steg på kjøkkenet, og teksten på knappen som tar ordren dit. */
export function nextStep(status: OrderStatus, type: DeliveryType): { to: OrderStatus; label: string } | null {
  switch (status) {
    case "new":
      return { to: "in_progress", label: "Start" };
    case "in_progress":
      return { to: "ready", label: "Klar" };
    case "ready":
      return { to: "completed", label: type === "delivery" ? "Levert" : type === "eat_in" ? "Servert" : "Hentet" };
    default:
      return null;
  }
}

/** Minutter mellom to tidspunkt (avrundet ned). */
export function minutesBetween(from: string | Date, to: string | Date = new Date()): number {
  return Math.max(0, Math.floor((new Date(to).getTime() - new Date(from).getTime()) / 60000));
}

/** 7 → «7 min», 75 → «1 t 15 min» */
export function formatMinutes(min: number | null): string {
  if (min === null) return "–";
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} t ${m} min` : `${h} t`;
}

export function formatOrderNumber(n: number) {
  return `#${n}`;
}
