"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { toast } from "@/components/ui/Toast";
import { renewQr } from "../actions";

/** Lager ny QR-kode for en enhet (den gamle slutter å virke). */
export function RenewQr({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <>
      <button className="flex items-center gap-1 text-[12px] text-gray-500 underline" onClick={() => setOpen(true)}>
        <RefreshCw className="size-3" /> Ny kode
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={`Ny QR-kode for ${name}?`}>
        <p className="text-sm text-muted">Den gamle koden slutter å virke. Bruk dette hvis en lapp er borte eller har havnet feil sted. Husk å skrive ut og bytte lappen.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={() => setOpen(false)}>Avbryt</Button>
          <Button variant="primary" disabled={pending}
            onClick={() => start(async () => { const r = await renewQr(id); toast(r.message, r.ok ? "ok" : "error"); if (r.ok) { setOpen(false); router.refresh(); } })}>Lag ny kode</Button>
        </div>
      </Modal>
    </>
  );
}
