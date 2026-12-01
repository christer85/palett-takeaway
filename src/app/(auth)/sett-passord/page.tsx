import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Wordmark } from "@/components/ui/Logo";
import { safeNext } from "@/lib/safe-next";
import { SetPasswordForm } from "./SetPasswordForm";

export const metadata = { title: "Lag passord" };

export default async function SetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ neste?: string; nytt?: string }>;
}) {
  const { neste, nytt } = await searchParams;
  const reset = nytt === "1";
  const next = safeNext(neste);
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/logg-inn");
  const { data: hasPassword } = await supabase.rpc("has_password");
  if (hasPassword && !reset) redirect(next);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-shell p-4">
      <div className="mb-7 flex flex-col items-center gap-2 text-shell-text">
        <Wordmark tone="light" className="h-12" />
        <span className="text-sm tracking-wide text-shell-muted">
          Backoffice
        </span>
      </div>
      <div className="w-full max-w-[400px] rounded-[28px] bg-surface p-2">
        <div className="rounded-[22px] border border-line bg-card p-7">
          <SetPasswordForm next={next} email={data.user.email ?? ""} reset={reset} />
        </div>
      </div>
    </div>
  );
}
