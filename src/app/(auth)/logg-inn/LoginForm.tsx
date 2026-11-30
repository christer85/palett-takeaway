"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Eye, EyeOff, Loader2 } from "lucide-react";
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

export function LoginForm({
  next,
  callbackError,
}: {
  next: string;
  callbackError?: boolean;
}) {
  const { dict } = useI18n();
  const supabase = useRef(createClient()).current;
  const [mode, setMode] = useState<"email" | "phone">("email");
  const [step, setStep] = useState<"start" | "code">("start");
  const [input, setInput] = useState("");
  const [target, setTarget] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(
    callbackError ? dict.login.callbackError : null,
  );
  const [busy, setBusy] = useState<null | "code" | "password">(null);
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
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

  const callbackUrl = () =>
    `${window.location.origin}/auth/callback?neste=${encodeURIComponent(next)}`;

  function mapError(message: string, status?: number) {
    const m = message.toLowerCase();
    if (
      status === 429 ||
      m.includes("rate limit") ||
      m.includes("security purposes")
    )
      return dict.login.rateLimited;
    if (
      m.includes("provider") ||
      m.includes("not enabled") ||
      m.includes("signups not allowed")
    )
      return dict.login.providerOff;
    if (
      m.includes("token") ||
      m.includes("otp") ||
      m.includes("expired") ||
      m.includes("invalid")
    )
      return dict.login.invalidCode;
    return dict.login.genericError;
  }

  async function sendCode(to: string) {
    setBusy("code");
    setError(null);
    const { error } =
      mode === "email"
        ? await supabase.auth.signInWithOtp({
            email: to,
            options: { emailRedirectTo: callbackUrl(), shouldCreateUser: true },
          })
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
    const value =
      mode === "email" ? input.trim().toLowerCase() : normalizePhone(input);
    if (!value || (mode === "email" && !EMAIL.test(value))) {
      setError(
        mode === "email" ? dict.login.invalidEmail : dict.login.invalidPhone,
      );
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
        ? await supabase.auth.verifyOtp({
            email: target,
            token: code,
            type: "email",
          })
        : await supabase.auth.verifyOtp({
            phone: target,
            token: code,
            type: "sms",
          });
    if (error) {
      setBusy(null);
      setError(mapError(error.message, error.status));
      setCode("");
      return;
    }
    // Passord er påkrevd: første gang sendes brukeren til «Lag passord».
    if (mode === "email") {
      const { data: hasPassword } = await supabase.rpc("has_password");
      if (hasPassword === false)
        return window.location.assign(
          `/sett-passord?neste=${encodeURIComponent(next)}`,
        );
    }
    // Full innlasting så server-komponentene får den nye sesjonen.
    window.location.assign(next);
  }

  async function onPassword(e: React.FormEvent) {
    e.preventDefault();
    const email = input.trim().toLowerCase();
    if (!EMAIL.test(email)) return setError(dict.login.invalidEmail);
    if (!password) return setError(dict.login.passwordMissing);
    setBusy("password");
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) {
      setBusy(null);
      const code = (error as { code?: string }).code;
      if (error.status === 429 || code === "over_request_rate_limit")
        return setError(dict.login.rateLimited);
      if (
        code === "invalid_credentials" ||
        error.message.toLowerCase().includes("invalid login")
      )
        return setError(dict.login.wrongPassword);
      return setError(dict.login.genericError);
    }
    window.location.assign(next);
  }

  async function onCodeInstead() {
    const value = input.trim().toLowerCase();
    if (!EMAIL.test(value)) return setError(dict.login.invalidEmail);
    setTarget(value);
    if (await sendCode(value)) setStep("code");
  }

  if (step === "start") {
    return (
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-ink">
          {dict.login.title}
        </h1>
        {mode === "email" && (
          <p className="mt-1.5 text-sm text-muted">{dict.login.subtitle}</p>
        )}

        <form
          onSubmit={mode === "email" ? onPassword : onStart}
          noValidate
          className="mt-6"
        >
          <label
            htmlFor="login-id"
            className="mb-1.5 block text-sm font-medium text-ink"
          >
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
              <span className="border-r border-line px-3 text-sm text-muted">
                +47
              </span>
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

          {mode === "email" && (
            <>
              <label
                htmlFor="login-password"
                className="mt-4 mb-1.5 block text-sm font-medium text-ink"
              >
                {dict.login.password}
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPw ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-11 w-full rounded-xl border border-line bg-card px-3 pr-11 text-[15px] text-ink outline-none focus:ring-2 focus:ring-ring"
                  aria-invalid={!!error}
                  aria-describedby={error ? "login-error" : undefined}
                />
                <button
                  type="button"
                  onClick={() => setShowPw(!showPw)}
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded-lg p-1.5 text-muted hover:text-ink"
                  aria-label={
                    showPw ? dict.login.hidePassword : dict.login.showPassword
                  }
                >
                  {showPw ? (
                    <EyeOff className="size-4" />
                  ) : (
                    <Eye className="size-4" />
                  )}
                </button>
              </div>
            </>
          )}

          {error && (
            <p
              id="login-error"
              role="alert"
              className="mt-2 text-sm text-crit-fg"
            >
              {error}
            </p>
          )}

          <Button
            type="submit"
            variant="primary"
            disabled={!!busy}
            className="mt-4 h-11 w-full"
          >
            {!!busy && busy === (mode === "email" ? "password" : "code") && (
              <Loader2 className="size-4 animate-spin" />
            )}
            {mode === "email" ? dict.login.signIn : dict.login.sendCode}
          </Button>
        </form>

        {mode === "email" && (
          <div className="mt-5 border-t border-line pt-4 text-center">
            <p className="text-[13px] text-muted">{dict.login.firstTime}</p>
            <Button
              type="button"
              disabled={!!busy}
              onClick={onCodeInstead}
              className="mt-2 h-10 w-full"
            >
              {busy === "code" && <Loader2 className="size-4 animate-spin" />}
              {dict.login.codeInstead}
            </Button>
          </div>
        )}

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
      <h1 className="text-xl font-semibold tracking-tight text-ink">
        {dict.login.codeTitle}
      </h1>
      <p className="mt-1.5 text-sm text-muted">
        {mode === "email"
          ? t(dict.login.codeSent, { target })
          : t(dict.login.codeSentSms, { target: formatPhone(target) })}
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

      <Button
        type="submit"
        variant="primary"
        disabled={!!busy || code.length !== 6}
        className="mt-5 h-11 w-full"
      >
        {busy && <Loader2 className="size-4 animate-spin" />}
        {dict.login.verify}
      </Button>

      <button
        type="button"
        disabled={cooldown > 0 || !!busy}
        onClick={() => sendCode(target)}
        className="mt-3 w-full text-center text-sm text-muted hover:text-ink disabled:hover:text-muted"
      >
        {cooldown > 0
          ? t(dict.login.resendIn, { s: cooldown })
          : dict.login.resend}
      </button>
    </form>
  );
}
