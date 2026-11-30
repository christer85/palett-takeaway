"use client";

import { useSyncExternalStore } from "react";
import { CheckCircle2, AlertCircle } from "lucide-react";
import { cn } from "./cn";

type ToastItem = { id: number; message: string; tone: "ok" | "error" };
let items: ToastItem[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Kort melding nederst på skjermen, f.eks. «Lagret.» */
export function toast(message: string, tone: "ok" | "error" = "ok") {
  const id = Date.now() + Math.random();
  items = [...items, { id, message, tone }];
  emit();
  setTimeout(() => {
    items = items.filter((t) => t.id !== id);
    emit();
  }, 3500);
}

export function Toaster() {
  const list = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => items,
    () => items,
  );
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4" aria-live="polite">
      {list.map((t) => (
        <div
          key={t.id}
          className={cn(
            "pointer-events-auto flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-medium shadow-lg",
            t.tone === "ok" ? "bg-ink text-surface" : "bg-crit-fg text-white",
          )}
        >
          {t.tone === "ok" ? <CheckCircle2 className="size-4" /> : <AlertCircle className="size-4" />}
          {t.message}
        </div>
      ))}
    </div>
  );
}
