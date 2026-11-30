"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { PasswordFields } from "@/components/forms/PasswordFields";
import { passwordProblem } from "@/lib/password";
import { signOut } from "@/app/actions";
import { setPassword } from "./actions";

export function SetPasswordForm({
  next,
  email,
}: {
  next: string;
  email: string;
}) {
  const [password, setPw] = useState("");
  const [repeat, setRepeat] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const problem =
      password !== repeat
        ? "Passordene er ikke like."
        : passwordProblem(password, email);
    if (problem) return setError(problem);
    start(async () => {
      const res = await setPassword(password, repeat);
      if (!res.ok)
        return setError(res.message ?? "Kunne ikke lagre passordet.");
      window.location.assign(next);
    });
  }

  return (
    <div>
      <form onSubmit={submit} noValidate>
        <h1 className="text-xl font-semibold tracking-tight text-ink">
          Lag et passord
        </h1>
        <p className="mt-1.5 mb-6 text-sm text-muted">
          Neste gang logger du inn med{" "}
          <span className="font-medium text-ink">{email}</span> og passordet.
          Glemmer du det, kan du alltid få en kode på e-post.
        </p>
        {/* Skjult brukernavn så passordbehandleren lagrer riktig konto */}
        <input
          type="email"
          name="username"
          autoComplete="username"
          value={email}
          readOnly
          hidden
        />
        <PasswordFields
          password={password}
          repeat={repeat}
          onPassword={setPw}
          onRepeat={setRepeat}
          disabled={pending}
        />
        {error && (
          <p role="alert" className="mt-3 text-sm text-crit-fg">
            {error}
          </p>
        )}
        <Button
          type="submit"
          variant="primary"
          disabled={pending}
          className="mt-5 h-11 w-full"
        >
          {pending && <Loader2 className="size-4 animate-spin" />}
          Lagre og fortsett
        </Button>
      </form>
      <form action={signOut}>
        <button
          type="submit"
          className="mt-3 w-full text-center text-[13px] text-muted hover:text-ink"
        >
          Logg ut
        </button>
      </form>
    </div>
  );
}
