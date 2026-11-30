import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import QRCode from "qrcode";
import { createClient } from "@/lib/supabase/server";
import { getIkContext } from "@/lib/data/ik";
import { PrintButton } from "@/components/ik/PrintButton";
import { RenewQr } from "./RenewQr";

export const metadata = { title: "QR-koder for kjøl og frys" };

const KIND: Record<string, string> = { kjol: "Kjøl", frys: "Frys", varmholding: "Varmholding" };
const c = (v: number) => String(Number(v)).replace(".", ",");

export default async function QrPage() {
  const ctx = await getIkContext();
  if (!ctx.isManager) notFound();
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "backoffice.palett.no";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const supabase = await createClient();
  const { data: units } = await supabase
    .from("ik_cold_units")
    .select("id, name, kind, min_c, max_c, placement, qr_token")
    .eq("location_id", ctx.locationId)
    .eq("is_active", true)
    .is("deleted_at", null)
    .order("sort_order")
    .order("name");

  const labels = await Promise.all(
    (units ?? []).map(async (u) => {
      const url = `${proto}://${host}/internkontroll/ik-mat?enhet=${u.qr_token}`;
      const svg = await QRCode.toString(url, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#000000", light: "#ffffff" } });
      return { ...u, url, svg };
    }),
  );

  return (
    <div className="min-h-dvh bg-white p-6 text-black print:p-0">
      <div className="mx-auto max-w-4xl">
        <div className="mb-6 flex flex-wrap items-center gap-3 print:hidden">
          <div className="flex-1">
            <h1 className="text-xl font-semibold">QR-koder for temperaturlogging</h1>
            <p className="text-sm text-gray-600">Skriv ut og fest på døra til hver enhet. Ansatte skanner med mobilkameraet og logger temperaturen direkte.</p>
          </div>
          <Link href="/internkontroll/ik-mat" className="text-sm text-gray-600 underline">Tilbake</Link>
          <PrintButton />
        </div>
        {labels.length === 0 ? (
          <p className="text-sm text-gray-600">Ingen enheter i bruk.</p>
        ) : (
          <div className="grid grid-cols-2 gap-6 print:gap-4">
            {labels.map((u) => (
              <div key={u.id} className="flex break-inside-avoid flex-col items-center rounded-2xl border-2 border-black p-6 text-center">
                <p className="text-sm font-medium tracking-wide uppercase">Temperaturlogg</p>
                <p className="mt-1 text-3xl font-bold">{u.name}</p>
                <p className="text-sm">{KIND[u.kind]} · {c(u.min_c)} til {c(u.max_c)} °C{u.placement ? ` · ${u.placement}` : ""}</p>
                <div className="my-4 size-44" dangerouslySetInnerHTML={{ __html: u.svg }} />
                <p className="text-sm">Skann med kameraet for å registrere</p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/brand/palett-logo.png" alt="Palett" className="mt-3 h-5" />
                <div className="mt-3 print:hidden"><RenewQr id={u.id} name={u.name} /></div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
