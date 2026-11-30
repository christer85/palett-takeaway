"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { toast } from "@/components/ui/Toast";
import { lockPayPeriod } from "../actions";

export function LockButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button variant="primary" className="h-8 px-3 text-[13px]" disabled={pending} onClick={() => start(async () => { const r = await lockPayPeriod(id); toast(r.message ?? "", r.ok ? "ok" : "error"); router.refresh(); })}>
      <Lock className="size-3.5" /> Lås perioden
    </Button>
  );
}
