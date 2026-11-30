import { timingSafeEqual } from "node:crypto";
import * as webpush from "web-push";

/**
 * Tar imot ferdige push-meldinger fra databasen (trigger på public.notifications via pg_net)
 * og sender dem med Web Push. Ruten leser ingen data selv; den er beskyttet med en delt hemmelighet.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Message = { endpoint: string; p256dh: string; auth: string; payload: { title: string; body?: string; url?: string; tag?: string } };

function authorized(header: string | null) {
  const secret = process.env.PUSH_DISPATCH_SECRET;
  if (!secret || !header?.startsWith("Bearer ")) return false;
  const a = Buffer.from(header.slice(7));
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  if (!authorized(request.headers.get("authorization"))) return new Response("Ikke tilgang", { status: 401 });

  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return Response.json({ sent: 0, reason: "VAPID mangler" });
  webpush.setVapidDetails(process.env.VAPID_SUBJECT ?? "mailto:noreply@palett.no", pub, priv);

  const body = (await request.json().catch(() => null)) as { messages?: Message[] } | null;
  const messages = (body?.messages ?? []).slice(0, 2000);
  let sent = 0;
  const gone: string[] = [];
  await Promise.all(
    messages.map(async (m) => {
      if (!m.endpoint?.startsWith("https://")) return;
      try {
        await webpush.sendNotification(
          { endpoint: m.endpoint, keys: { p256dh: m.p256dh, auth: m.auth } },
          JSON.stringify({ title: m.payload.title, body: m.payload.body ?? "", url: m.payload.url ?? "/varsler", tag: m.payload.tag }),
          { TTL: 24 * 3600, urgency: "normal" },
        );
        sent++;
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) gone.push(m.endpoint);
      }
    }),
  );
  return Response.json({ sent, gone });
}
