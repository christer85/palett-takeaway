"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, Settings } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/components/ui/cn";
import { NOTIFICATION_FIELDS, timeAgo, type NotificationRow } from "@/lib/notifications";
import { useShell } from "./ShellProvider";

/** Bjelle med antall uleste varsler. Oppdateres i sanntid (RLS: bare egne varsler). */
export function NotificationBell() {
  const { user } = useShell();
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationRow[] | null>(null);
  const [now, setNow] = useState(0);
  const panel = useRef<HTMLDivElement>(null);
  const openRef = useRef(false);
  useEffect(() => {
    openRef.current = open;
  }, [open]);

  const loadCount = useCallback(async () => {
    const { count } = await supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null);
    setUnread(count ?? 0);
  }, [supabase]);

  const loadItems = useCallback(async () => {
    const { data } = await supabase.from("notifications").select(NOTIFICATION_FIELDS).order("created_at", { ascending: false }).limit(15);
    setItems(data ?? []);
    setNow(Date.now());
  }, [supabase]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- første henting fra databasen
    void loadCount();
    const channel = supabase
      .channel(`varsler:${user.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` }, () => {
        void loadCount();
        if (openRef.current) void loadItems();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, user.id, loadCount, loadItems]);

  // Tall på app-ikonet (installert app, der nettleseren støtter det)
  useEffect(() => {
    const nav = navigator as Navigator & { setAppBadge?: (n: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
    if (unread > 0) nav.setAppBadge?.(unread).catch(() => {});
    else nav.clearAppBadge?.().catch(() => {});
  }, [unread]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (panel.current && !panel.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  async function markRead(ids: string[]) {
    if (!ids.length) return;
    const stamp = new Date().toISOString();
    setItems((list) => list?.map((n) => (ids.includes(n.id) ? { ...n, read_at: n.read_at ?? stamp } : n)) ?? null);
    setUnread((u) => Math.max(0, u - ids.length));
    await supabase.from("notifications").update({ read_at: stamp }).in("id", ids).is("read_at", null);
  }

  async function markAll() {
    const stamp = new Date().toISOString();
    setItems((list) => list?.map((n) => ({ ...n, read_at: n.read_at ?? stamp })) ?? null);
    setUnread(0);
    await supabase.from("notifications").update({ read_at: stamp }).is("read_at", null);
  }

  return (
    <div ref={panel} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen(!open);
          if (!open) void loadItems();
        }}
        className="relative rounded-lg p-2 text-muted hover:bg-card-muted hover:text-ink"
        aria-label={unread ? `Varsler, ${unread} uleste` : "Varsler"}
        aria-expanded={open}
      >
        <Bell className="size-5" />
        {unread > 0 && (
          <span className="absolute top-0.5 right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-crit-fg px-1 text-[10px] font-semibold text-white tabular">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-x-2 top-16 z-50 overflow-hidden rounded-2xl border border-line bg-card shadow-xl sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-[380px]">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="text-sm font-semibold text-ink">Varsler</p>
            <div className="flex items-center gap-1">
              {unread > 0 && (
                <button type="button" onClick={markAll} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[12px] text-muted hover:bg-card-muted hover:text-ink">
                  <CheckCheck className="size-3.5" /> Merk alle som lest
                </button>
              )}
              <Link href="/varsler?fane=innstillinger" onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-muted hover:bg-card-muted hover:text-ink" aria-label="Varselinnstillinger">
                <Settings className="size-4" />
              </Link>
            </div>
          </div>
          <ul className="max-h-[60vh] overflow-y-auto">
            {items === null ? (
              <li className="px-4 py-6 text-center text-sm text-muted">Laster …</li>
            ) : items.length === 0 ? (
              <li className="px-4 py-8 text-center text-sm text-muted">Ingen varsler ennå.</li>
            ) : (
              items.map((n) => (
                <li key={n.id} className="border-b border-line last:border-0">
                  <button
                    type="button"
                    onClick={() => {
                      void markRead([n.id]);
                      setOpen(false);
                      if (n.url) router.push(n.url);
                    }}
                    className={cn("flex w-full gap-3 px-4 py-3 text-left hover:bg-card-muted/60", !n.read_at && "bg-ok-bg/30")}
                  >
                    <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read_at ? "bg-transparent" : "bg-accent")} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-ink">{n.title}</span>
                      {n.body && <span className="mt-0.5 line-clamp-2 block text-[13px] text-muted">{n.body}</span>}
                    </span>
                    <span className="shrink-0 text-[11px] text-muted">{timeAgo(n.created_at, now)}</span>
                  </button>
                </li>
              ))
            )}
          </ul>
          <Link href="/varsler" onClick={() => setOpen(false)} className="block border-t border-line px-4 py-2.5 text-center text-[13px] font-medium text-accent hover:bg-card-muted/60">
            Se alle varsler
          </Link>
        </div>
      )}
    </div>
  );
}
