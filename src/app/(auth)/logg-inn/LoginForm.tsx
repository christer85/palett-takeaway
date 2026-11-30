"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/lib/i18n/client";
import { t } from "@/lib/i18n";
import { formatPhone } from "@/lib/format";
import { Button } from "@/components/ui/Button";

const RESEND_SECONDS = 60;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Telefoninnlogging (testnummer) kan slås på med NEXT_PUBLIC_PHONE_LOGIN=true
const PHONE_LOGIN = process.env.NEXT_PUBLIC_PHONE_LOGIN === "true";

/** Godtar «999 99 999», «+47 999 99 999» og «0047…». Returnerer E.164 uten «+» eller null. */
function normalizePhone(input: string): string | null {
  let d = input.replace(/\D/g, "");
  if (d.startsWith("0047")) d = d.slice(2);
  if (d.length === 8) d = "47" + d;
  return /^47[2-9]\d{7}$/.test(d) ? d : null;
}

export function LoginForm({ next, callbackError }: { next: string; callbackError?: boolean }) {
  const { dict } = useI18n();
  const supabase = useRef(createClient()).current;
  const [mode, setMode] = useState<"email" | "phone">("email");
  const [step, setStep] = useState<"start" | "code">("start");
  const [input, setInput] = useState("");
  const [target, setTarget] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(callbackError ? dict.login.callbackError : null);
  const [busy, setBusy] = useState<null | "code" | "google" | "azure">(null);
  const [cooldown, setCooldown] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  useEffect(() => {
    if (step === "code") codeRef.current?.focus();
  }, [step]);

  const callbackUrl = () => `${window.location.origin}/auth/callback?neste=${encodeURIComponent(next)}`;

  function mapError(message: string, status?: number) {
    const m = message.toLowerCase();
    if (status === 429 || m.includes("rate limit") || m.includes("security purposes")) return dict.login.rateLimited;
    if (m.includes("provider") || m.includes("not enabled") || m.includes("signups not allowed")) return dict.login.providerOff;
    if (m.includes("token") || m.includes("otp") || m.includes("expired") || m.includes("invalid")) return dict.login.invalidCode;
    return dict.login.genericError;
  }

  async function sendCode(to: string) {
    setBusy("code");
    setError(null);
    const { error } =
      mode === "email"
        ? await supabase.auth.signInWithOtp({ email: to, options: { emailRedirectTo: callbackUrl(), shouldCreateUser: true } })
        : await supabase.auth.signInWithOtp({ phone: to });
    setBusy(null);
    if (error) {
      setError(mapError(error.message, error.status));
      return false;
    }
    setCooldown(RESEND_SECONDS);
    return true;
  }

  async function onStart(e: React.FormEvent) {
    e.preventDefault();
    const value = mode === "email" ? input.trim().toLowerCase() : normalizePhone(input);
    if (!value || (mode === "email" && !EMAIL.test(value))) {
      setError(mode === "email" ? dict.login.invalidEmail : dict.login.invalidPhone);
      return;
    }
    setTarget(value);
    if (await sendCode(value)) setStep("code");
  }

  async function onCode(e: React.FormEvent) {
    e.preventDefault();
    if (code.length !== 6) return;
    setBusy("code");
    setError(null);
    const { error } =
      mode === "email"
        ? await supabase.auth.verifyOtp({ email: target, token: code, type: "email" })
        : await supabase.auth.verifyOtp({ phone: target, token: code, type: "sms" });
    if (error) {
      setBusy(null);
      setError(mapError(error.message, error.status));
      setCode("");
      return;
    }
    // Full innlasting så server-komponentene får den nye sesjonen.
    window.location.assign(next);
  }

  async function oauth(provider: "google" | "azure") {
    setBusy(provider);
    setError(null);
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: callbackUrl(), scopes: provider === "azure" ? "email openid profile" : undefined },
    });
    if (error) {
      setBusy(null);
      setError(mapError(error.message, error.status));
    }
    // Ellers sendes nettleseren videre til Google/Microsoft
  }

  if (step === "start") {
    return (
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-ink">{dict.login.title}</h1>
        {mode === "email" && <p className="mt-1.5 text-sm text-muted">{dict.login.subtitle}</p>}

        {mode === "email" && (
          <>
            <div className="mt-6 space-y-2">
              <Button type="button" className="h-11 w-full" disabled={!!busy} onClick={() => oauth("google")}>
                {busy === "google" ? <Loader2 className="size-4 animate-spin" /> : <GoogleIcon />}
                {dict.login.google}
              </Button>
              <Button type="button" className="h-11 w-full" disabled={!!busy} onClick={() => oauth("azure")}>
                {busy === "azure" ? <Loader2 className="size-4 animate-spin" /> : <MicrosoftIcon />}
                {dict.login.microsoft}
              </Button>
            </div>
            <div className="my-5 flex items-center gap-3 text-[13px] text-muted">
              <span className="h-px flex-1 bg-line" />
              {dict.login.or}
              <span className="h-px flex-1 bg-line" />
            </div>
          </>
        )}

        <form onSubmit={onStart} noValidate className={mode === "phone" ? "mt-6" : undefined}>
          <label htmlFor="login-id" className="mb-1.5 block text-sm font-medium text-ink">
            {mode === "email" ? dict.login.email : dict.login.phone}
          </label>
          {mode === "email" ? (
            <input
              id="login-id"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="navn@firma.no"
              className="h-11 w-full rounded-xl border border-line bg-card px-3 text-[15px] text-ink outline-none placeholder:text-muted/60 focus:ring-2 focus:ring-ring"
              aria-invalid={!!error}
              aria-describedby={error ? "login-error" : undefined}
            />
          ) : (
            <div className="flex h-11 items-center rounded-xl border border-line bg-card focus-within:ring-2 focus-within:ring-ring">
              <span className="border-r border-line px-3 text-sm text-muted">+47</span>
              <input
                id="login-id"
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                autoFocus
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="999 99 999"
                className="h-full flex-1 bg-transparent px-3 text-[15px] text-ink outline-none tabular placeholder:text-muted/60"
                aria-invalid={!!error}
              />
            </div>
          )}

          {error && (
            <p id="login-error" role="alert" className="mt-2 text-sm text-crit-fg">
              {error}
            </p>
          )}

          <Button type="submit" variant="primary" disabled={!!busy} className="mt-4 h-11 w-full">
            {busy === "code" && <Loader2 className="size-4 animate-spin" />}
            {dict.login.sendCode}
          </Button>
        </form>

        {PHONE_LOGIN && (
          <button
            type="button"
            onClick={() => {
              setMode(mode === "email" ? "phone" : "email");
              setInput("");
              setError(null);
            }}
            className="mt-4 w-full text-center text-[13px] text-muted hover:text-ink"
          >
            {mode === "email" ? dict.login.usePhone : dict.login.useEmail}
          </button>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={onCode} noValidate>
      <button
        type="button"
        onClick={() => {
          setStep("start");
          setCode("");
          setError(null);
        }}
        className="-ml-1 mb-3 inline-flex items-center gap-1 rounded-lg px-1 py-0.5 text-sm text-muted hover:text-ink"
      >
        <ArrowLeft className="size-4" />
        {dict.login.changeEmail}
      </button>
      <h1 className="text-xl font-semibold tracking-tight text-ink">{dict.login.codeTitle}</h1>
      <p className="mt-1.5 text-sm text-muted">
        {mode === "email" ? t(dict.login.codeSent, { target }) : t(dict.login.codeSentSms, { target: formatPhone(target) })}
      </p>

      <label htmlFor="code" className="sr-only">
        {dict.login.code}
      </label>
      <input
        ref={codeRef}
        id="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
        placeholder="••••••"
        className="mt-6 h-14 w-full rounded-xl border border-line bg-card text-center text-2xl font-semibold tracking-[0.5em] text-ink outline-none tabular placeholder:text-muted/40 focus:ring-2 focus:ring-ring"
        aria-invalid={!!error}
      />

      {error && (
        <p role="alert" className="mt-2 text-sm text-crit-fg">
          {error}
        </p>
      )}

      <Button type="submit" variant="primary" disabled={!!busy || code.length !== 6} className="mt-5 h-11 w-full">
        {busy && <Loader2 className="size-4 animate-spin" />}
        {dict.login.verify}
      </Button>

      <button
        type="button"
        disabled={cooldown > 0 || !!busy}
        onClick={() => sendCode(target)}
        className="mt-3 w-full text-center text-sm text-muted hover:text-ink disabled:hover:text-muted"
      >
        {cooldown > 0 ? t(dict.login.resendIn, { s: cooldown }) : dict.login.resend}
      </button>
    </form>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8Z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1Z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9Z" />
    </svg>
  );
}

function MicrosoftIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
      <path fill="#F25022" d="M1 1h10.5v10.5H1z" />
      <path fill="#7FBA00" d="M12.5 1H23v10.5H12.5z" />
      <path fill="#00A4EF" d="M1 12.5h10.5V23H1z" />
      <path fill="#FFB900" d="M12.5 12.5H23V23H12.5z" />
    </svg>
  );
}
