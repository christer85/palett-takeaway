"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { getOpenStatus, openStatusLabel, type OpeningHour } from "@/lib/opening";

/** Statusmerket i toppfeltet. Regnes på nytt hvert minutt så det skifter når stedet åpner eller stenger. */
export function OpenStatusBadge({ hours, lang }: { hours: OpeningHour[]; lang: "nb" | "en" }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);
  const status = getOpenStatus(hours, now);
  const tone = status.open ? (status.closingSoon ? "warn" : "ok") : "off";
  return (
    <Badge tone={tone}>
      <span suppressHydrationWarning>{openStatusLabel(status, lang)}</span>
    </Badge>
  );
}
