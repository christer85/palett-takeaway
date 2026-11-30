"use client";

import { useEffect, useState } from "react";
import { Download, Share, SquarePlus, Check } from "lucide-react";
import { Button } from "@/components/ui/Button";

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
type Mode = "loading" | "installed" | "prompt" | "ios" | "manual";

/** Viser hvordan backoffice installeres som app på denne enheten. */
export function InstallApp() {
  const [mode, setMode] = useState<Mode>("loading");
  const [event, setEvent] = useState<PromptEvent | null>(null);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- avhenger av nettleseren, kan ikke avgjøres på serveren
    setMode(standalone ? "installed" : ios ? "ios" : "manual");
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvent(e as PromptEvent);
      setMode("prompt");
    };
    const onInstalled = () => setMode("installed");
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (mode === "loading") return null;
  if (mode === "installed")
    return (
      <p className="flex items-center gap-2 text-sm text-ok-fg">
        <Check className="size-4" /> Du bruker appen.
      </p>
    );
  if (mode === "prompt")
    return (
      <Button
        variant="primary"
        onClick={async () => {
          await event?.prompt();
          const choice = await event?.userChoice;
          if (choice?.outcome === "accepted") setMode("installed");
        }}
      >
        <Download className="size-4" /> Installer Palett-appen
      </Button>
    );
  if (mode === "ios")
    return (
      <ol className="space-y-1.5 text-sm text-ink">
        <li className="flex items-center gap-2">
          <span className="flex size-5 items-center justify-center rounded-full bg-card-muted text-[11px] font-semibold">1</span>
          Åpne siden i <strong>Safari</strong>.
        </li>
        <li className="flex items-center gap-2">
          <span className="flex size-5 items-center justify-center rounded-full bg-card-muted text-[11px] font-semibold">2</span>
          Trykk <Share className="size-4 text-accent" aria-label="Del" /> <strong>Del</strong>.
        </li>
        <li className="flex items-center gap-2">
          <span className="flex size-5 items-center justify-center rounded-full bg-card-muted text-[11px] font-semibold">3</span>
          Velg <SquarePlus className="size-4" aria-hidden /> <strong>Legg til på Hjem-skjerm</strong>.
        </li>
      </ol>
    );
  return (
    <p className="text-sm text-muted">
      I Chrome eller Edge: trykk installer-ikonet i adresselinjen, eller menyen ⋮ → «Installer Palett». På Android: menyen ⋮ → «Legg til på startsiden».
    </p>
  );
}
