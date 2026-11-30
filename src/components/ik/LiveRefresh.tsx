"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/components/ui/cn";

/**
 * Lytter på endringer i internkontroll-tabeller via Supabase Realtime og henter siden på nytt.
 * RLS gjelder også for sanntid, så brukeren får bare beskjed om rader hun/han kan se.
 */
export function LiveRefresh({ locationId, tables = ["ik_deviations", "ik_temperature_logs"], showBadge = false }: {
  locationId: string;
  tables?: string[];
  showBadge?: boolean;
}) {
  const router = useRouter();
  const [live, setLive] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const supabase = createClient();
    let channel = supabase.channel(`ik-live:${locationId}:${tables.join(",")}`);
    for (const table of tables) {
      channel = channel.on("postgres_changes", { event: "*", schema: "public", table, filter: `location_id=eq.${locationId}` }, () => {
        // Samle flere hendelser til én oppdatering
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => router.refresh(), 600);
      });
    }
    channel.subscribe((status) => setLive(status === "SUBSCRIBED"));
    return () => {
      if (timer.current) clearTimeout(timer.current);
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locationId, tables.join(","), router]);

  if (!showBadge) return null;
  return (
    <span className="inline-flex items-center gap-1.5 text-[12px] text-muted" title={live ? "Oppdateres automatisk" : "Kobler til …"}>
      <span className={cn("size-2 rounded-full", live ? "animate-pulse bg-ok-fg" : "bg-off-fg")} />
      {live ? "Live" : "Kobler til"}
    </span>
  );
}
