import { LoginForm } from "./LoginForm";
import { Wordmark } from "@/components/ui/Logo";
import { safeNext } from "@/lib/safe-next";

export const metadata = { title: "Logg inn" };

export default async function LoginPage({
  searchParams,
}: PageProps<"/logg-inn">) {
  const { neste, feil } = await searchParams;
  const next = safeNext(neste);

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
          <LoginForm next={next} callbackError={feil === "1"} />
        </div>
      </div>
    </div>
  );
}
