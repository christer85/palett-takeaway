"use client";

import { useState } from "react";
import { ArrowLeft, Eye, EyeOff, Loader2, MailCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/lib/i18n/client";
import { Button } from "@/components/ui/Button";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const field =
  "h-11 w-full rounded-xl border border-line bg-card px-3 text-[15px] text-ink outline-none placeholder:text-muted/60 focus:ring-2 focus:ring-ring";

/**
 * Innlogging med e-post og passord. Nye brukere kommer inn via invitasjon på e-post,
 * og «Glemt passord?» sender en lenke for å lage nytt passord. Ingen kan registrere seg selv.
 */
export function LoginForm({ next, callbackError }: { next: string; callbackError?: boolean }) {
  const { dict } = useI18n();
  const [supabase] = useState(() => createClient());
  const [mode, setMode] = useState<"login" | "forgot" | "sent">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(callbackError ? dict.login.callbackError : null);

  async function onLogin(e: React.FormEvent) {
    e.preventDefault();
    const value = email.trim().toLowerCase();
    if (!EMAIL.test(value)) return setError(dict.login.invalidEmail);
    if (!password) return setError(dict.login.passwordMissing);
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email: value, password });
    if (error) {
      setBusy(false);
      const code = (error as { code?: string }).code;
      if (error.status === 429 || code === "over_request_rate_limit") return setError(dict.login.rateLimited);
      if (code === "email_not_confirmed") return setError(dict.login.notConfirmed);
      if (code === "invalid_credentials" || error.message.toLowerCase().includes("invalid login")) return setError(dict.login.wrongPassword);
      return setError(dict.login.genericError);
    }
    // Full innlasting så server-komponentene får den nye sesjonen.
    window.location.assign(next);
  }

  async function onForgot(e: React.FormEvent) {
    e.preventDefault();
    const value = email.trim().toLowerCase();
    if (!EMAIL.test(value)) return setError(dict.login.invalidEmail);
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.resetPasswordForEmail(value, {
      redirectTo: `${window.location.origin}/auth/callback?neste=${encodeURIComponent("/sett-passord?nytt=1")}`,
    });
    setBusy(false);
    // Vi sier ikke om adressen finnes eller ikke
    if (error && (error.status === 429 || error.message.toLowerCase().includes("rate"))) return setError(dict.login.rateLimited);
    setMode("sent");
  }

  if (mode === "sent") {
    return (
      <div className="text-center">
        <MailCheck className="mx-auto size-10 text-accent" />
        <h1 className="mt-3 text-xl font-semibold tracking-tight text-ink">{dict.login.checkEmail}</h1>
        <p className="mt-2 text-sm text-muted">{dict.login.resetSent.replace("{email}", email.trim().toLowerCase())}</p>
        <button type="button" onClick={() => { setMode("login"); setPassword(""); }} className="mt-6 text-sm font-medium text-accent hover:underline">
          {dict.login.backToLogin}
        </button>
      </div>
    );
  }

  if (mode === "forgot") {
    return (
      <form onSubmit={onForgot} noValidate>
        <button type="button" onClick={() => { setMode("login"); setError(null); }} className="-ml-1 mb-3 inline-flex items-center gap-1 rounded-lg px-1 py-0.5 text-sm text-muted hover:text-ink">
          <ArrowLeft className="size-4" /> {dict.login.backToLogin}
        </button>
        <h1 className="text-xl font-semibold tracking-tight text-ink">{dict.login.forgotTitle}</h1>
        <p className="mt-1.5 text-sm text-muted">{dict.login.forgotText}</p>
        <label htmlFor="forgot-email" className="mt-6 mb-1.5 block text-sm font-medium text-ink">{dict.login.email}</label>
        <input id="forgot-email" type="email" inputMode="email" autoComplete="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} placeholder="navn@firma.no" className={field} />
        {error && <p role="alert" className="mt-2 text-sm text-crit-fg">{error}</p>}
        <Button type="submit" variant="primary" disabled={busy} className="mt-4 h-11 w-full">
          {busy && <Loader2 className="size-4 animate-spin" />} {dict.login.sendResetLink}
        </Button>
      </form>
    );
  }

  return (
    <div>
      <h1 className="text-xl font-semibold tracking-tight text-ink">{dict.login.title}</h1>
      <p className="mt-1.5 text-sm text-muted">{dict.login.subtitle}</p>
      <form onSubmit={onLogin} noValidate className="mt-6">
        <label htmlFor="login-id" className="mb-1.5 block text-sm font-medium text-ink">{dict.login.email}</label>
        <input
          id="login-id"
          type="email"
          inputMode="email"
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="navn@firma.no"
          className={field}
          aria-invalid={!!error}
          aria-describedby={error ? "login-error" : undefined}
        />
        <div className="mt-4 mb-1.5 flex items-center justify-between">
          <label htmlFor="login-password" className="block text-sm font-medium text-ink">{dict.login.password}</label>
          <button type="button" onClick={() => { setMode("forgot"); setError(null); }} className="text-[13px] font-medium text-accent hover:underline">
            {dict.login.forgot}
          </button>
        </div>
        <div className="relative">
          <input
            id="login-password"
            type={showPw ? "text" : "password"}
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={`${field} pr-11`}
            aria-invalid={!!error}
            aria-describedby={error ? "login-error" : undefined}
          />
          <button
            type="button"
            onClick={() => setShowPw(!showPw)}
            className="absolute top-1/2 right-2 -translate-y-1/2 rounded-lg p-1.5 text-muted hover:text-ink"
            aria-label={showPw ? dict.login.hidePassword : dict.login.showPassword}
          >
            {showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
        {error && (
          <p id="login-error" role="alert" className="mt-2 text-sm text-crit-fg">
            {error}
          </p>
        )}
        <Button type="submit" variant="primary" disabled={busy} className="mt-5 h-11 w-full">
          {busy && <Loader2 className="size-4 animate-spin" />} {dict.login.signIn}
        </Button>
      </form>
      <p className="mt-6 border-t border-line pt-4 text-center text-[13px] text-muted">{dict.login.inviteOnly}</p>
    </div>
  );
}
