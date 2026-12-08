import {
  Home,
  ShoppingBag,
  UtensilsCrossed,
  Users,
  CalendarClock,
  Radio,
  Settings,
  Receipt,
  ChefHat,
  CalendarCheck,
  CalendarDays,
  BarChart3,
  Landmark,
  LayoutGrid,
  Tags,
  UserRound,
  Gift,
  Percent,
  Sun,
  CalendarRange,
  Inbox,
  IdCard,
  ClipboardList,
  Globe,
  Bike,
  Store,
  CreditCard,
  Sparkles,
  Plane,
  Megaphone,
  CalendarOff,
  UserCircle,
  ShieldCheck,
  SlidersHorizontal,
  ShieldAlert,
  Thermometer,
  Grid3X3,
  CalendarHeart,
  GraduationCap,
  Archive,
  FileCheck2,
  Wheat,
  BookOpen,
  ClipboardCheck,
  Package,
  Boxes,
  Truck,
  ListChecks,
  ShoppingCart,
  Lightbulb,
  type LucideIcon,
} from "lucide-react";
import type { Dict } from "@/lib/i18n";

type NavKey = keyof Dict["nav"];
type Bi = { nb: string; en: string };

export type NavLeaf = {
  key: NavKey;
  href: string;
  icon: LucideIcon;
  phase: number;
  empty: { title: Bi; text: Bi };
  /** Skjules for rollen Ansatt */
  managerOnly?: boolean;
};

export type NavGroup = {
  key: NavKey;
  icon: LucideIcon;
  href?: string;
  phase?: number;
  children?: NavLeaf[];
};

const leaf = (
  key: NavKey,
  href: string,
  icon: LucideIcon,
  phase: number,
  title: Bi,
  text: Bi,
): NavLeaf => ({ key, href, icon, phase, empty: { title, text } });

export const NAV: NavGroup[] = [
  { key: "hjem", icon: Home, href: "/", phase: 3 },
  {
    key: "minSide",
    icon: UserCircle,
    children: [
      leaf("minPlan", "/min", CalendarDays, 7, { nb: "", en: "" }, { nb: "", en: "" }),
      leaf("tilgjengelighet", "/min/tilgjengelighet", CalendarOff, 7, { nb: "", en: "" }, { nb: "", en: "" }),
      leaf("minFravaer", "/min/fravaer", Plane, 7, { nb: "", en: "" }, { nb: "", en: "" }),
    ],
  },
  {
    key: "salg",
    icon: ShoppingBag,
    children: [
      leaf("ordrer", "/salg/ordrer", Receipt, 5,
        { nb: "Fant ingen ordrer", en: "No orders found" },
        { nb: "Ordrer vises her når gjester bestiller.", en: "Orders appear here when guests order." }),
      leaf("pagaende", "/salg/pagaende", ChefHat, 5,
        { nb: "Ingen ordrer på kjøkkenet", en: "No orders in the kitchen" },
        { nb: "Nye ordrer dukker opp her med én gang de kommer inn.", en: "New orders show up here as soon as they arrive." }),
      leaf("reservasjoner", "/salg/reservasjoner", CalendarCheck, 5,
        { nb: "Ingen reservasjoner", en: "No reservations" },
        { nb: "Reservasjoner vises her når gjester bestiller bord.", en: "Reservations appear here when guests book a table." }),
      leaf("statistikk", "/salg/statistikk", BarChart3, 6,
        { nb: "Ingen salg i perioden", en: "No sales in this period" },
        { nb: "Statistikken fylles ut når de første ordrene er registrert.", en: "Statistics fill in once the first orders are registered." }),
      leaf("oppgjor", "/salg/oppgjor", Landmark, 6,
        { nb: "Ingen oppgjør ennå", en: "No settlements yet" },
        { nb: "Ukesoppgjør for nettbetalinger vises her.", en: "Weekly settlements for online payments appear here." }),
    ],
  },
  {
    key: "meny",
    icon: UtensilsCrossed,
    children: [
      leaf("produkter", "/meny/produkter", LayoutGrid, 4,
        { nb: "Ingen produkter ennå", en: "No products yet" },
        { nb: "Legg til retter og drikke, så vises de her.", en: "Add dishes and drinks and they will appear here." }),
      leaf("varegrupper", "/meny/varegrupper", Tags, 4,
        { nb: "Ingen varegrupper", en: "No product groups" },
        { nb: "Varegrupper knytter produkter til riktig mva-sats.", en: "Product groups link products to the right VAT rate." }),
    ],
  },
  {
    key: "gjester",
    icon: Users,
    children: [
      leaf("kunder", "/gjester/kunder", UserRound, 8,
        { nb: "Ingen kunder ennå", en: "No customers yet" },
        { nb: "Kunder vises her etter første bestilling.", en: "Customers appear here after their first order." }),
      leaf("bonus", "/gjester/bonus", Gift, 8,
        { nb: "Bonus er ikke satt opp", en: "Rewards not set up" },
        { nb: "Gi gjestene cashback på hver bestilling.", en: "Give guests cashback on every order." }),
      leaf("rabatter", "/gjester/rabatter", Percent, 8,
        { nb: "Ingen rabatter", en: "No discounts" },
        { nb: "Rabatter og rabattkoder vises her.", en: "Discounts and codes appear here." }),
    ],
  },
  {
    key: "vaktplan",
    icon: CalendarClock,
    children: [
      leaf("iDag", "/vaktplan/i-dag", Sun, 7,
        { nb: "Ingen vakter i dag", en: "No shifts today" },
        { nb: "Dagens vakter og stemplinger vises her.", en: "Today's shifts and punches appear here." }),
      leaf("plan", "/vaktplan/plan", CalendarRange, 7,
        { nb: "Ingen vakter planlagt", en: "No shifts planned" },
        { nb: "Lag vakter for dag, uke eller måned.", en: "Create shifts by day, week or month." }),
      leaf("tilAvgjorelse", "/vaktplan/til-avgjorelse", Inbox, 7,
        { nb: "Ingenting å avgjøre", en: "Nothing to decide" },
        { nb: "Søknader om fri, vaktbytter og rettinger havner her.", en: "Time-off requests, swaps and corrections land here." }),
      leaf("medarbeidere", "/vaktplan/medarbeidere", IdCard, 7,
        { nb: "Ingen medarbeidere", en: "No employees" },
        { nb: "Legg til medarbeidere med rolle, stillingsprosent og timelønn.", en: "Add employees with role, position and hourly wage." }),
      leaf("fravaer", "/vaktplan/fravaer", Plane, 7,
        { nb: "Ingen fravær", en: "No absence" },
        { nb: "Ferie, sykdom og permisjon vises her.", en: "Vacation, sickness and leave appear here." }),
      leaf("nyheter", "/vaktplan/nyheter", Megaphone, 7,
        { nb: "Ingen nyheter", en: "No news" },
        { nb: "Nyheter til de ansatte vises her.", en: "News for employees appear here." }),
      leaf("timelister", "/vaktplan/timelister", ClipboardList, 7,
        { nb: "Ingen timelister", en: "No timesheets" },
        { nb: "Timelister lages automatisk fra stemplinger.", en: "Timesheets are created automatically from punches." }),
      { ...leaf("rapport", "/vaktplan/rapport", BarChart3, 7,
        { nb: "Ingen data", en: "No data" },
        { nb: "Timer, lønnskostnad og fravær per medarbeider.", en: "Hours, labour cost and absence per employee." }), managerOnly: true },
      leaf("innstillinger", "/vaktplan/innstillinger", SlidersHorizontal, 7,
        { nb: "Innstillinger for vaktplan", en: "Schedule settings" },
        { nb: "Funksjoner, vakttyper, lønn, stempling og avtalemaler settes opp her.", en: "Functions, shift types, pay, punching and contract templates are set up here." }),
    ],
  },
  {
    key: "lager",
    icon: Package,
    children: [
      leaf("lagerOversikt", "/lager/oversikt", Boxes, 12,
        { nb: "Lageroversikten kommer i L-2", en: "Stock overview coming in L-2" },
        { nb: "Beholdning per vare, beregnet fra lagerbevegelser. Varer under minimum markeres.", en: "Stock per item, calculated from movements." }),
      leaf("varer", "/lager/varer", Package, 12,
        { nb: "Ingen varer", en: "No items" },
        { nb: "Legg inn varer med EPD-nr, art.nr, enheter og innpris.", en: "Add items with EPD, article no., units and cost." }),
      leaf("leverandorer", "/lager/leverandorer", Truck, 12,
        { nb: "Ingen leverandører", en: "No suppliers" },
        { nb: "Leverandører og produsenter med bestillingsmåte og leveringsdager.", en: "Suppliers and producers with ordering method and delivery days." }),
      leaf("varetelling", "/lager/telling", ListChecks, 12,
        { nb: "Varetelling kommer i L-2", en: "Stock count coming in L-2" },
        { nb: "Gå gjennom varene og før opp faktisk antall. Avvik blir justeringer.", en: "Count items; differences become adjustments." }),
      leaf("bestillinger", "/lager/bestillinger", ShoppingCart, 12,
        { nb: "Bestillinger kommer i L-3", en: "Purchase orders coming in L-3" },
        { nb: "Bestillinger hos leverandører, sending og varemottak.", en: "Purchase orders, sending and receiving." }),
      { ...leaf("bestillingsforslag", "/lager/forslag", Lightbulb, 12,
        { nb: "Ingen forslag", en: "No suggestions" },
        { nb: "Forslag ut fra beholdning, min/maks og bestilte varer.", en: "Suggestions from stock, min/max and open orders." }), managerOnly: true },
    ],
  },
  {
    key: "internkontroll",
    icon: ClipboardCheck,
    children: [
      leaf("ikOversikt", "/internkontroll/oversikt", LayoutGrid, 11,
        { nb: "Ingen data ennå", en: "No data yet" },
        { nb: "Oversikt over avvik, risiko og årshjul.", en: "Overview of deviations, risks and the annual plan." }),
      leaf("avvik", "/internkontroll/avvik", ShieldAlert, 11,
        { nb: "Ingen avvik", en: "No deviations" },
        { nb: "Registrer avvik når noe går galt, så det blir fulgt opp.", en: "Register deviations so they are followed up." }),
      leaf("ikMat", "/internkontroll/ik-mat", Thermometer, 11,
        { nb: "Ingen logger ennå", en: "No logs yet" },
        { nb: "Temperatur, varemottak og renhold.", en: "Temperature, goods receipt and cleaning." }),
      leaf("risiko", "/internkontroll/risiko", Grid3X3, 11,
        { nb: "Ingen risikoanalyser", en: "No risk assessments" },
        { nb: "Kartlegg hva som kan gå galt, og hva dere gjør for å hindre det.", en: "Map what can go wrong and how you prevent it." }),
      leaf("handboker", "/internkontroll/handboker", BookOpen, 11,
        { nb: "Ingen håndbøker", en: "No handbooks" },
        { nb: "Rutiner og håndbøker med versjoner og kvittering.", en: "Procedures with versions and acknowledgement." }),
      leaf("arshjul", "/internkontroll/arshjul", CalendarHeart, 11,
        { nb: "Tomt årshjul", en: "Empty annual plan" },
        { nb: "Faste aktiviteter gjennom året.", en: "Recurring activities through the year." }),
      leaf("kompetanse", "/internkontroll/kompetanse", GraduationCap, 11,
        { nb: "Ingen kurs registrert", en: "No courses" },
        { nb: "Kurs og sertifikater med utløpsdato.", en: "Courses and certificates with expiry." }),
      leaf("allergener", "/internkontroll/allergener", Wheat, 11,
        { nb: "Ingen retter", en: "No dishes" },
        { nb: "Allergener og næringsinnhold for alle retter.", en: "Allergens and nutrition for all dishes." }),
      { ...leaf("tilsyn", "/internkontroll/tilsyn", FileCheck2, 11,
        { nb: "Tilsynsrapport", en: "Inspection report" },
        { nb: "Alt tilsynet ber om, klart til utskrift.", en: "Everything inspectors ask for, ready to print." }), managerOnly: true },
      { ...leaf("arkiv", "/internkontroll/arkiv", Archive, 11,
        { nb: "Arkivet er tomt", en: "Archive is empty" },
        { nb: "Slettede elementer og historikk.", en: "Deleted items and history." }), managerOnly: true },
      { ...leaf("ikInnstillinger", "/internkontroll/innstillinger", SlidersHorizontal, 11,
        { nb: "Innstillinger", en: "Settings" },
        { nb: "Roller i internkontrollen.", en: "Roles in internal control." }), managerOnly: true },
    ],
  },
  {
    key: "kanaler",
    icon: Radio,
    children: [
      leaf("nettbestilling", "/kanaler/nettbestilling", Globe, 8,
        { nb: "Nettbestilling er ikke publisert", en: "Online ordering not published" },
        { nb: "Publiser menyen så gjestene kan bestille på nett.", en: "Publish the menu so guests can order online." }),
      leaf("wolt", "/kanaler/wolt", Bike, 8,
        { nb: "Wolt er ikke tilkoblet", en: "Wolt not connected" },
        { nb: "Ordrer fra Wolt vises sammen med de andre når kanalen er koblet til.", en: "Wolt orders appear alongside others once connected." }),
      leaf("foodora", "/kanaler/foodora", Bike, 8,
        { nb: "Foodora er ikke tilkoblet", en: "Foodora not connected" },
        { nb: "Ordrer fra Foodora vises sammen med de andre når kanalen er koblet til.", en: "Foodora orders appear alongside others once connected." }),
    ],
  },
  {
    key: "innstillinger",
    icon: Settings,
    children: [
      leaf("butikk", "/innstillinger/butikk", Store, 3,
        { nb: "Butikken er ikke satt opp", en: "Store not set up" },
        { nb: "Navn, adresse og åpningstider settes opp her.", en: "Name, address and opening hours are set up here." }),
      leaf("betaling", "/innstillinger/betaling", CreditCard, 8,
        { nb: "Ingen betalingsmåter", en: "No payment methods" },
        { nb: "Velg hvordan gjestene kan betale.", en: "Choose how guests can pay." }),
      leaf("aiAssistenter", "/innstillinger/ai-assistenter", Sparkles, 9,
        { nb: "«Spør Palett» er ikke satt opp", en: "“Ask Palett” not set up" },
        { nb: "AI-hjelpen svarer på spørsmål om egne data.", en: "The AI assistant answers questions about your data." }),
      leaf("tilgang", "/innstillinger/tilgang", ShieldCheck, 8,
        { nb: "Ingen andre brukere", en: "No other users" },
        { nb: "Gi kolleger tilgang med riktig rolle og sted.", en: "Give colleagues access with the right role and location." }),
    ],
  },
];

/** Finn gruppe og side for en sti, til brødsmulesti og plassholdere. */
export function findNav(pathname: string): { group?: NavGroup; leaf?: NavLeaf } {
  for (const group of NAV) {
    if (group.href && group.href === pathname) return { group };
    for (const l of group.children ?? []) {
      if (pathname === l.href || pathname.startsWith(l.href + "/")) return { group, leaf: l };
    }
  }
  return {};
}

/** Sider rollen Ansatt kan se. Alt annet i menyen skjules og sperres for ansatte. */
export const EMPLOYEE_PAGES = new Set<string>([
  "/min",
  "/min/tilgjengelighet",
  "/min/fravaer",
  "/min/vaktplan",
  "/salg/ordrer",
  "/salg/pagaende",
  "/lager/oversikt",
  "/lager/varer",
  "/lager/telling",
  "/lager/bestillinger",
  "/internkontroll/oversikt",
  "/internkontroll/avvik",
  "/internkontroll/ik-mat",
  "/internkontroll/handboker",
  "/internkontroll/arshjul",
  "/internkontroll/kompetanse",
  "/internkontroll/allergener",
]);

/** Felles kjøkkenbruker (iPad): bare disse sidene, ingenting annet. */
export const KITCHEN_PAGES = new Set<string>(["/internkontroll/ik-mat", "/internkontroll/handboker", "/internkontroll/avvik"]);
export const KITCHEN_HOME = "/internkontroll/ik-mat";

type Role = "full" | "leader" | "employee" | "kitchen";

const leafVisible = (l: NavLeaf, role: Role) =>
  role === "kitchen" ? KITCHEN_PAGES.has(l.href) : role !== "employee" || (!l.managerOnly && EMPLOYEE_PAGES.has(l.href));

/** Menyen slik den skal vises for en rolle (tomme grupper fjernes). */
export function navFor(role: Role): NavGroup[] {
  return NAV.flatMap((g) => {
    if (!g.children) return role === "kitchen" ? [] : [g];
    const children = g.children.filter((c) => leafVisible(c, role));
    return children.length ? [{ ...g, children }] : [];
  });
}

/** Kan rollen åpne denne stien? Sider utenfor menyen (profil, varsler) er åpne for alle unntatt kjøkkenbrukeren. */
export function canOpen(pathname: string, role: Role): boolean {
  if (role === "kitchen") {
    // Undersider (f.eks. /internkontroll/handboker/<id>) hører til siden over
    return [...KITCHEN_PAGES].some((p) => pathname === p || pathname.startsWith(`${p}/`));
  }
  if (role !== "employee") return true;
  const { leaf } = findNav(pathname);
  return leaf ? leafVisible(leaf, role) : true;
}
