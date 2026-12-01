import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_PATHS = ["/logg-inn", "/auth", "/api/varsler/send", "/manifest.webmanifest", "/sw.js"];
// Sider innloggede brukere sendes bort fra (callback må alltid få kjøre)
const GUEST_ONLY = ["/logg-inn"];

export async function updateSession(request: NextRequest) {
  // Stien sendes videre til layouten (brukes til å sperre sider etter rolle)
  const next = () => {
    const headers = new Headers(request.headers);
    headers.set("x-pathname", request.nextUrl.pathname);
    return NextResponse.next({ request: { headers } });
  };
  let response = next();

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = next();
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // Ikke legg kode mellom createServerClient og getClaims – det kan gi tilfeldige utlogginger.
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims;
  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_PATHS.some((p) => path === p || path.startsWith(p + "/"));

  if (!user && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/logg-inn";
    // Ta med spørreparametre (f.eks. ?enhet= fra QR-kode) så brukeren lander riktig etter innlogging
    const target = path + request.nextUrl.search;
    url.search = target !== "/" ? `?neste=${encodeURIComponent(target)}` : "";
    return copyCookies(response, NextResponse.redirect(url));
  }

  const guestOnly = GUEST_ONLY.some((p) => path === p || path.startsWith(p + "/"));
  if (user && guestOnly) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return copyCookies(response, NextResponse.redirect(url));
  }

  return response;
}

function copyCookies(from: NextResponse, to: NextResponse) {
  from.cookies.getAll().forEach((c) => to.cookies.set(c));
  return to;
}
