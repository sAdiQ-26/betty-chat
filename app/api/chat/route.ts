import { NextRequest, NextResponse } from "next/server";

// The n8n agent can take a while (LLM + calendar + Airtable + Gmail tool calls),
// so give the function room. Vercel Hobby allows up to 60s.
export const maxDuration = 60;
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_MESSAGE_LENGTH = 2000;
const UPSTREAM_TIMEOUT_MS = 55_000;

// Very small in-memory throttle. On serverless this is per-instance, so it is a
// speed bump against accidental loops / casual abuse, not a hard rate limiter.
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 20;
const hits = new Map<string, number[]>();

function isRateLimited(key: string): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  recent.push(now);
  hits.set(key, recent);

  if (hits.size > 500) {
    for (const [k, times] of hits) {
      if (times.every((t) => now - t >= RATE_LIMIT_WINDOW_MS)) hits.delete(k);
    }
  }
  return recent.length > RATE_LIMIT_MAX_REQUESTS;
}

/**
 * n8n's "Respond to Webhook" node returns { reply, sessionId }, but depending on
 * how the workflow is wired it can also come back as an array, or as the raw
 * agent output under a different key. Dig the text out of whatever we get.
 */
function extractReply(payload: unknown): string | null {
  if (payload == null) return null;
  if (typeof payload === "string") {
    const trimmed = payload.trim();
    return trimmed.length ? trimmed : null;
  }
  if (Array.isArray(payload)) {
    for (const item of payload) {
      const found = extractReply(item);
      if (found) return found;
    }
    return null;
  }
  if (typeof payload === "object") {
    const obj = payload as Record<string, unknown>;
    for (const key of ["reply", "output", "text", "message", "answer", "response"]) {
      const value = obj[key];
      if (typeof value === "string" && value.trim()) return value.trim();
    }
    if (obj.json) return extractReply(obj.json);
    if (obj.data) return extractReply(obj.data);
  }
  return null;
}

export async function POST(req: NextRequest) {
  const webhookUrl = process.env.N8N_WEBHOOK_URL;
  if (!webhookUrl) {
    console.error("N8N_WEBHOOK_URL is not set");
    return NextResponse.json(
      { error: "config", reply: null, message: "Chat is not configured yet." },
      { status: 500 }
    );
  }

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";

  if (isRateLimited(ip)) {
    return NextResponse.json(
      { error: "rate_limited", reply: null, message: "Too many messages. Give it a moment." },
      { status: 429 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad_request", reply: null }, { status: 400 });
  }

  const message = typeof body.message === "string" ? body.message.trim() : "";
  const sessionId = typeof body.sessionId === "string" ? body.sessionId.slice(0, 120) : "";

  if (!message) {
    return NextResponse.json({ error: "empty_message", reply: null }, { status: 400 });
  }
  if (message.length > MAX_MESSAGE_LENGTH) {
    return NextResponse.json({ error: "message_too_long", reply: null }, { status: 413 });
  }
  if (!sessionId) {
    return NextResponse.json({ error: "missing_session", reply: null }, { status: 400 });
  }

  // Matches the fields read by the "Normalize Chat Input" node in the workflow.
  const payload = {
    message,
    sessionId,
    name: typeof body.name === "string" ? body.name.slice(0, 120) : "",
    email: typeof body.email === "string" ? body.email.slice(0, 200) : "",
    phone: typeof body.phone === "string" ? body.phone.slice(0, 60) : "",
    pageUrl:
      typeof body.pageUrl === "string" && body.pageUrl
        ? body.pageUrl.slice(0, 500)
        : "https://www.bettylabrancherealtor.com/",
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "x-session-id": sessionId,
    };
    // Optional shared secret, if you add a header-auth credential to the n8n webhook.
    if (process.env.N8N_WEBHOOK_SECRET) {
      headers["x-webhook-secret"] = process.env.N8N_WEBHOOK_SECRET;
    }

    const upstream = await fetch(webhookUrl, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
      cache: "no-store",
    });

    const raw = await upstream.text();

    if (!upstream.ok) {
      console.error("n8n webhook error", upstream.status, raw.slice(0, 500));
      return NextResponse.json(
        { error: "upstream", reply: null, status: upstream.status },
        { status: 502 }
      );
    }

    let parsed: unknown = raw;
    try {
      parsed = JSON.parse(raw);
    } catch {
      /* n8n returned plain text — extractReply handles the string case */
    }

    const reply = extractReply(parsed);
    if (!reply) {
      console.error("Could not find a reply in n8n response:", raw.slice(0, 500));
      return NextResponse.json({ error: "empty_reply", reply: null }, { status: 502 });
    }

    return NextResponse.json({ reply, sessionId });
  } catch (err) {
    const aborted = err instanceof Error && err.name === "AbortError";
    console.error(aborted ? "n8n webhook timed out" : "n8n webhook request failed", err);
    return NextResponse.json(
      { error: aborted ? "timeout" : "network", reply: null },
      { status: 504 }
    );
  } finally {
    clearTimeout(timeout);
  }
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    configured: Boolean(process.env.N8N_WEBHOOK_URL),
  });
}
