"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { toast } from "@/components/ui/Toast";
import { savePushSubscription } from "@/app/(app)/min/actions";

type State = "loading" | "unsupported" | "ios-browser" | "denied" | "off" | "on";

function isIos() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}
function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

/** Slå push-varsler av/på for denne enheten (nettleser, installert app). */
export function PushToggle({ onLabel = "Slå på push-varsler på denne enheten", className }: { onLabel?: string; className?: string }) {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

  useEffect(() => {
    let alive = true;
    (async () => {
      let next: State;
      if (!key) next = "unsupported";
      else if (isIos() && !isStandalone()) next = "ios-browser";
      else if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) next = "unsupported";
      else if (Notification.permission === "denied") next = "denied";
      else next = (await (await navigator.serviceWorker.register("/sw.js")).pushManager.getSubscription()) ? "on" : "off";
      if (alive) setState(next);
    })();
    return () => {
      alive = false;
    };
  }, [key]);

  async function toggle() {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.register("/sw.js");
      const existing = await reg.pushManager.getSubscription();
      if (existing) {
        await existing.unsubscribe();
        await savePushSubscription(null, existing.endpoint);
        setState("off");
        return toast("Push-varsler er slått av på denne enheten.");
      }
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "off");
        return toast("Du må tillate varsler for å få push.", "error");
      }
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key!) });
      const j = sub.toJSON();
      const r = await savePushSubscription({ endpoint: j.endpoint!, p256dh: j.keys!.p256dh, auth: j.keys!.auth });
      toast(r.ok ? "Push-varsler er slått på." : (r.message ?? "Kunne ikke slå på varsler."), r.ok ? "ok" : "error");
      setState(r.ok ? "on" : "off");
    } catch {
      toast("Kunne ikke endre push-varsler på denne enheten.", "error");
    } finally {
      setBusy(false);
    }
  }

  if (state === "unsupported") return <p className="text-[13px] text-muted">Denne nettleseren støtter ikke push-varsler. Du ser fortsatt varslene i bjellen.</p>;
  if (state === "ios-browser")
    return (
      <p className="text-[13px] text-muted">
        På iPhone og iPad må appen legges til på Hjem-skjermen først: trykk Del-knappen i Safari → «Legg til på Hjem-skjerm». Åpne appen derfra og slå på push her.
      </p>
    );
  if (state === "denied")
    return <p className="text-[13px] text-muted">Varsler er blokkert for denne siden. Tillat varsler i nettleserens eller telefonens innstillinger, og last siden på nytt.</p>;
  return (
    <Button className={className} onClick={toggle} disabled={state === "loading" || busy}>
      {busy || state === "loading" ? <Loader2 className="size-4 animate-spin" /> : state === "on" ? <BellOff className="size-4" /> : <Bell className="size-4" />}
      {state === "on" ? "Slå av push på denne enheten" : onLabel}
    </Button>
  );
}

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}
