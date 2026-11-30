import type { Store } from "@/lib/data/store";
import { formatOrgNumber, isValidOrgNumber } from "@/lib/format";

export type SetupState = "done" | "todo" | "requested";
export type SetupItem = {
  key: "menu" | "company" | "logo" | "hours" | "payment" | "till";
  title: string;
  status: string;
  state: SetupState;
  action: { kind: "link"; href: string; label: string } | { kind: "request"; target: "payment" | "till"; label: string };
};

export function getSetupItems(store: Store, lang: "nb" | "en"): SetupItem[] {
  const nb = lang === "nb";
  const { settings, location, hours, productCount, tills } = store;
  const edit = nb ? "Endre" : "Edit";
  const request = nb ? "Be om oppstart" : "Request setup";
  const openDays = hours.filter((h) => !h.is_closed).length;
  const orgOk = !!settings.org_number && isValidOrgNumber(settings.org_number);
  const tillState: SetupState = tills.some((t) => t.status === "connected")
    ? "done"
    : tills.some((t) => t.status === "requested")
      ? "requested"
      : "todo";
  const payState: SetupState =
    settings.online_payment_status === "connected" ? "done" : settings.online_payment_status === "requested" ? "requested" : "todo";

  const stateText = (s: SetupState) =>
    s === "done" ? (nb ? "Tilkoblet" : "Connected") : s === "requested" ? (nb ? "Oppstart forespurt – vi tar kontakt" : "Setup requested – we'll be in touch") : nb ? "Ikke tilkoblet" : "Not connected";

  return [
    {
      key: "menu",
      title: nb ? "Meny" : "Menu",
      state: productCount > 0 ? "done" : "todo",
      status: productCount > 0 ? (nb ? `${productCount} retter` : `${productCount} items`) : nb ? "Ingen retter ennå" : "No items yet",
      action: { kind: "link", href: "/meny/produkter", label: edit },
    },
    {
      key: "company",
      title: nb ? "Selskap og navn" : "Company and name",
      state: settings.company_name && orgOk ? "done" : "todo",
      status:
        settings.company_name && orgOk
          ? `${settings.company_name} · ${formatOrgNumber(settings.org_number)}`
          : !settings.company_name
            ? nb ? "Mangler selskapsnavn" : "Company name missing"
            : nb ? "Mangler organisasjonsnummer" : "Organisation number missing",
      action: { kind: "link", href: "/innstillinger/butikk#selskap", label: edit },
    },
    {
      key: "logo",
      title: "Logo",
      state: location.logo_url ? "done" : "todo",
      status: location.logo_url ? (nb ? "Lastet opp" : "Uploaded") : nb ? "Ingen logo lastet opp" : "No logo uploaded",
      action: { kind: "link", href: "/innstillinger/butikk#logo", label: edit },
    },
    {
      key: "hours",
      title: nb ? "Åpningstider" : "Opening hours",
      state: openDays > 0 ? "done" : "todo",
      status:
        openDays === 7 ? (nb ? "Åpent alle dager" : "Open every day")
        : openDays > 0 ? (nb ? `Åpent ${openDays} dager i uka` : `Open ${openDays} days a week`)
        : nb ? "Ikke satt" : "Not set",
      action: { kind: "link", href: "/innstillinger/butikk#apningstider", label: edit },
    },
    {
      key: "payment",
      title: nb ? "Betaling på nett" : "Online payments",
      state: payState,
      status: stateText(payState),
      action: payState === "todo" ? { kind: "request", target: "payment", label: request } : { kind: "link", href: "/innstillinger/betaling", label: edit },
    },
    {
      key: "till",
      title: nb ? "Kasse" : "Till",
      state: tillState,
      status: stateText(tillState),
      action: tillState === "todo" ? { kind: "request", target: "till", label: request } : { kind: "link", href: "/salg/oppgjor", label: edit },
    },
  ];
}
