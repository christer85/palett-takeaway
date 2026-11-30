"use client";

import { useTransition } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { requestSetup } from "@/app/(app)/setup-actions";

export function RequestSetupButton({ target, label, disabled }: { target: "payment" | "till"; label: string; disabled?: boolean }) {
  const [pending, start] = useTransition();
  return (
    <Button
      disabled={disabled || pending}
      onClick={() => start(async () => void (await requestSetup(target)))}
      className="h-8 px-3 text-[13px]"
    >
      {pending && <Loader2 className="size-3.5 animate-spin" />}
      {label}
    </Button>
  );
}
