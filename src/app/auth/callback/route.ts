import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

/** Bare interne stier er lov som videresending (hindrer åpen omdirigering). */
function safeNext(value: string | null) {
  return value && /^\/(?![/\\])[^\\\s]*$/.test(value) ? value : "/";
}

/**
 * Retur fra Google/Microsoft (?code=) og fra innloggingslenken i e-post (?code= eller ?token_hash=&type=).
 * Bytter koden mot en sesjon (informasjonskapsler) og sender brukeren videre.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const next = safeNext(url.searchParams.get("neste"));
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const supabase = await createClient();

  let ok = false;
  if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  } else if (tokenHash && type) {
    ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type })).error;
  }

  if (ok) return NextResponse.redirect(new URL(next, url.origin));
  return NextResponse.redirect(new URL("/logg-inn?feil=1", url.origin));
}
