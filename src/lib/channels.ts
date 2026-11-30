// Innstillinger for nettbestilling (lagres i channels.settings)

export type WebSettings = {
  pickup: boolean;
  delivery: boolean;
  prep_minutes: number;
  delivery_fee_ore: number;
  min_order_ore: number;
  delivery_radius_km: number;
  preorder_days: number;
  allow_notes: boolean;
};

export const WEB_DEFAULTS: WebSettings = {
  pickup: true,
  delivery: false,
  prep_minutes: 20,
  delivery_fee_ore: 4900,
  min_order_ore: 0,
  delivery_radius_km: 3,
  preorder_days: 0,
  allow_notes: true,
};

export function webSettings(raw: unknown): WebSettings {
  return { ...WEB_DEFAULTS, ...((raw ?? {}) as Partial<WebSettings>) };
}
