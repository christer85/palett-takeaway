"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, CalendarOff, Plane, Users } from "lucide-react";
import { cn } from "@/components/ui/cn";

const TABS = [
  { href: "/min", label: "Min plan", icon: CalendarDays },
  { href: "/min/vaktplan", label: "Avdelingen", icon: Users },
  { href: "/min/tilgjengelighet", label: "Tilgjengelighet", icon: CalendarOff },
  { href: "/min/fravaer", label: "Ferie og fravær", icon: Plane },
];

/** Faner øverst på stor skjerm, fast meny nederst på mobil. */
export function MyNav() {
  const path = usePathname();
  return (
    <nav aria-label="Min side" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-card pb-[env(safe-area-inset-bottom)] lg:static lg:mx-auto lg:mt-4 lg:w-fit lg:rounded-2xl lg:border lg:p-1">
      {TABS.map((t) => {
        const active = path === t.href;
        return (
          <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined} className={cn("flex flex-1 flex-col items-center gap-0.5 px-4 py-2.5 text-[11px] lg:flex-row lg:gap-2 lg:rounded-xl lg:py-2 lg:text-sm", active ? "font-semibold text-accent lg:bg-ok-bg" : "text-muted")}>
            <t.icon className="size-5 lg:size-4" />
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
