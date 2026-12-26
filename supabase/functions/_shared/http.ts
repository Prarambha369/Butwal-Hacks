/**
 * Request and Slack helpers shared by the public Edge Functions (contact,
 * report). No Deno or npm imports, so Vitest can test them from my-app.
 */

// C0 controls other than tab/newline, DEL, and bidi overrides.
const CONTROL_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g;

export function clean(value: unknown, singleLine: boolean): string {
  if (typeof value !== "string") return "";
  let v = value.replace(CONTROL_RE, "");
  v = singleLine ? v.replace(/[\r\n\t]+/g, " ") : v.replace(/\r\n?/g, "\n");
  return v.trim();
}

export const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:"]{2,}$/;

/**
 * Slack escaping: &, < and > are the only characters Slack parses for links
 * and mentions (<!channel>, <@U123>, <url|text>). The zero-width space stops
 * a literal @channel/@here/@everyone from ever being read as a ping.
 */
export function escapeSlack(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/@(channel|here|everyone)/gi, "@\u200B$1");
}

/** Defuses @channel/@here/@everyone without HTML-style escaping (for plain-text email). */
export function defuseMentions(s: string): string {
  return s.replace(/@(channel|here|everyone)/gi, "@\u200B$1");
}

export function corsHeaders(origin: string | null, allowed: string[]): Record<string, string> {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
  if (origin && allowed.includes(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

export function json(status: number, body: unknown, cors: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

/** Adds the comma-separated extra origins from the environment to the defaults. */
export function withExtraOrigins(defaults: string[], extra: string | undefined): string[] {
  return [...defaults, ...(extra ?? "").split(",").map((o) => o.trim().replace(/\/$/, "")).filter(Boolean)];
}

export function clientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return req.headers.get("cf-connecting-ip") ?? req.headers.get("x-real-ip") ?? "unknown";
}

async function sha256Hex(s: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export interface RateEnv {
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  /** Salt for the hashed keys. Falls back to the service key. */
  CONTACT_IP_SALT?: string;
}

export type Log = (level: "info" | "warn" | "error", msg: string, extra?: Record<string, unknown>) => void;

/**
 * Counts one hit against `subject` (an IP address, a crash fingerprint)
 * through the contact_rate_limit_hit RPC (migration 154). Only the salted
 * hash is stored. Fails open, like the app's Redis limiter, so a database
 * hiccup never silently drops a real message.
 */
export async function underLimit(
  subject: string,
  limit: { max: number; windowSeconds: number },
  deps: { env: RateEnv; fetch: typeof fetch; log?: Log },
): Promise<boolean> {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, CONTACT_IP_SALT } = deps.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return true;
  try {
    const key = await sha256Hex(`${CONTACT_IP_SALT || SUPABASE_SERVICE_ROLE_KEY}:${subject}`);
    const res = await deps.fetch(`${SUPABASE_URL}/rest/v1/rpc/contact_rate_limit_hit`, {
      method: "POST",
      signal: AbortSignal.timeout(4_000),
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      },
      body: JSON.stringify({ p_key: key, p_max: limit.max, p_window_seconds: limit.windowSeconds }),
    });
    if (!res.ok) {
      deps.log?.("warn", "rate limit rpc failed", { status: res.status });
      return true;
    }
    return (await res.json()) !== false;
  } catch (err) {
    deps.log?.("warn", "rate limit rpc error", { error: err instanceof Error ? err.message : String(err) });
    return true;
  }
}

/**
 * Reads the body as UTF-8, counting bytes (not UTF-16 units) and stopping as
 * soon as it passes `maxBytes`, so an oversized body is never fully buffered.
 * Returns null when the limit is exceeded.
 */
export async function readLimited(req: Request, maxBytes: number): Promise<string | null> {
  if (!req.body) return "";
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  const all = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    all.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder().decode(all);
}
