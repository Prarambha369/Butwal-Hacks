/**
 * Contact form delivery for the static marketing site.
 *
 * www.butwalhacks.com is a static export on Cloudflare Pages, so the old
 * Next.js route (my-app/src/app/api/contact/route.ts, from 41e77e1) cannot run
 * there. This module is that route's logic moved to a Supabase Edge Function:
 * validate, email the team through Resend, and notify Slack through an
 * incoming webhook.
 *
 * Kept free of Deno and npm imports so Vitest can test it from my-app
 * (src/lib/__tests__/contact-function.test.ts). index.ts is the Deno entry
 * point that wires in the real environment.
 */

export const TOPICS = ["general", "volunteer", "sponsor", "press", "chapter"] as const;
export type Topic = (typeof TOPICS)[number];

export const LIMITS = {
  name: { min: 2, max: 100 },
  email: { max: 254 },
  subject: { min: 3, max: 150 },
  message: { min: 10, max: 5000 },
  bodyBytes: 16_384,
} as const;

/** Submissions allowed per hashed IP per window. */
export const RATE_LIMIT = { max: 5, windowSeconds: 600 } as const;

export const DEFAULT_ALLOWED_ORIGINS = ["https://www.butwalhacks.com"];
export const DEFAULT_CONTACT_TO = "contact@butwalhacks.com";
/** The sender the old route used; mail.butwalhacks.com is verified in Resend. */
export const DEFAULT_CONTACT_FROM = "Butwal Hacks Contact <contact@mail.butwalhacks.com>";

export interface ContactMessage {
  topic: Topic;
  name: string;
  email: string;
  subject: string;
  message: string;
}

export type ValidationResult =
  | { ok: true; data: ContactMessage }
  | { ok: false; spam: true }
  | { ok: false; spam?: false; error: string };

const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:"]{2,}$/;
// C0 controls other than tab/newline, DEL, and bidi overrides.
const CONTROL_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F‪-‮⁦-⁩]/g;

function clean(value: unknown, singleLine: boolean): string {
  if (typeof value !== "string") return "";
  let v = value.replace(CONTROL_RE, "");
  v = singleLine ? v.replace(/[\r\n\t]+/g, " ") : v.replace(/\r\n?/g, "\n");
  return v.trim();
}

/** Server-side validation. Never trusts the client's own checks. */
export function validateContact(input: unknown): ValidationResult {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { ok: false, error: "Invalid form data." };
  }
  const raw = input as Record<string, unknown>;

  // Honeypot: a field people never see. Anything in it is a bot.
  if (typeof raw.website === "string" && raw.website.trim() !== "") {
    return { ok: false, spam: true };
  }

  const topicRaw = clean(raw.topic, true);
  const topic: Topic = (TOPICS as readonly string[]).includes(topicRaw) ? (topicRaw as Topic) : "general";
  const name = clean(raw.name, true);
  const email = clean(raw.email, true).toLowerCase();
  const subject = clean(raw.subject, true);
  const message = clean(raw.message, false);

  if (name.length < LIMITS.name.min || name.length > LIMITS.name.max) {
    return { ok: false, error: `Name must be ${LIMITS.name.min}–${LIMITS.name.max} characters.` };
  }
  if (email.length > LIMITS.email.max || !EMAIL_RE.test(email)) {
    return { ok: false, error: "Enter a valid email address." };
  }
  if (subject.length < LIMITS.subject.min || subject.length > LIMITS.subject.max) {
    return { ok: false, error: `Subject must be ${LIMITS.subject.min}–${LIMITS.subject.max} characters.` };
  }
  if (message.length < LIMITS.message.min || message.length > LIMITS.message.max) {
    return { ok: false, error: `Message must be ${LIMITS.message.min}–${LIMITS.message.max} characters.` };
  }
  return { ok: true, data: { topic, name, email, subject, message } };
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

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

const TOPIC_LABELS: Record<Topic, string> = {
  general: "General question",
  volunteer: "Volunteering",
  sponsor: "Sponsorship",
  press: "Press",
  chapter: "Starting a chapter",
};

export function buildEmail(
  m: ContactMessage,
  opts: { from: string; to: string[]; receivedAt: string },
) {
  const topic = TOPIC_LABELS[m.topic];
  const text = [
    `Topic: ${topic}`,
    `Name: ${m.name}`,
    `Email: ${m.email}`,
    `Subject: ${m.subject}`,
    `Received: ${opts.receivedAt}`,
    "",
    m.message,
  ].join("\n");
  const html =
    `<h1 style="font-size:18px;">New contact form message</h1>` +
    `<p><strong>Topic:</strong> ${escapeHtml(topic)}</p>` +
    `<p><strong>Name:</strong> ${escapeHtml(m.name)}</p>` +
    `<p><strong>Email:</strong> ${escapeHtml(m.email)}</p>` +
    `<p><strong>Subject:</strong> ${escapeHtml(m.subject)}</p>` +
    `<p><strong>Received:</strong> ${escapeHtml(opts.receivedAt)}</p>` +
    `<p style="white-space:pre-wrap;">${escapeHtml(m.message)}</p>`;
  return {
    from: opts.from,
    to: opts.to,
    reply_to: m.email,
    subject: `[Contact · ${topic}] ${m.subject}`,
    text,
    html,
  };
}

/**
 * Plain-text copy for a Slack "email to channel" address. Slack renders the
 * email itself, so no mrkdwn is involved; the body is the same summary the
 * webhook gets. Mentions are defused in case Slack ever parses them.
 */
export function buildSlackEmail(m: ContactMessage, opts: { from: string; to: string; receivedAt: string }) {
  const preview = m.message.length > 300 ? `${m.message.slice(0, 300)}…` : m.message;
  return {
    from: opts.from,
    to: [opts.to],
    reply_to: m.email,
    subject: `[Contact · ${TOPIC_LABELS[m.topic]}] ${m.subject}`,
    text: defuseMentions(
      [
        `New contact message (${TOPIC_LABELS[m.topic]})`,
        `From: ${m.name} (${m.email})`,
        `Subject: ${m.subject}`,
        `Received: ${opts.receivedAt}`,
        "",
        preview,
      ].join("\n"),
    ),
  };
}

export function buildSlackPayload(m: ContactMessage, receivedAt: string) {
  const preview = m.message.length > 300 ? `${m.message.slice(0, 300)}…` : m.message;
  const text =
    `New contact message (${escapeSlack(TOPIC_LABELS[m.topic])})\n` +
    `From: ${escapeSlack(m.name)} (${escapeSlack(m.email)})\n` +
    `Subject: ${escapeSlack(m.subject)}\n` +
    `Received: ${receivedAt}\n` +
    `> ${escapeSlack(preview).replace(/\n/g, "\n> ")}`;
  // No link unfurling, no mrkdwn-driven mentions.
  return { text, unfurl_links: false, unfurl_media: false };
}

export interface ContactEnv {
  RESEND_API_KEY?: string;
  SLACK_WEBHOOK_URL?: string;
  /** Slack "email to channel" address; gets a plain-text copy via Resend. */
  SLACK_EMAIL_CHANNEL?: string;
  CONTACT_TO?: string;
  /** Name the old Vercel setup used; read when CONTACT_TO is unset. */
  CONTACT_EMAIL?: string;
  CONTACT_FROM?: string;
  /** Extra comma-separated origins, e.g. http://localhost:3000 for local testing. */
  CONTACT_ALLOWED_ORIGINS?: string;
  /** Salt for the IP hash used by the rate limit. Falls back to the service key. */
  CONTACT_IP_SALT?: string;
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
}

export interface Deps {
  env: ContactEnv;
  fetch: typeof fetch;
  now?: () => Date;
  log?: (level: "info" | "warn" | "error", msg: string, extra?: Record<string, unknown>) => void;
}

export function allowedOrigins(env: ContactEnv): string[] {
  const extra = (env.CONTACT_ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((o) => o.trim().replace(/\/$/, ""))
    .filter(Boolean);
  return [...DEFAULT_ALLOWED_ORIGINS, ...extra];
}

function corsHeaders(origin: string | null, env: ContactEnv): Record<string, string> {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
  if (origin && allowedOrigins(env).includes(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

function json(status: number, body: unknown, cors: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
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

/**
 * Counts one submission against the caller's hashed IP through the
 * contact_rate_limit_hit RPC (migration 154). Only the salted hash is stored,
 * never the IP. Fails open, like the app's Redis limiter, so a database hiccup
 * never silently drops a real message.
 */
export async function checkRateLimit(ip: string, deps: Deps): Promise<boolean> {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, CONTACT_IP_SALT } = deps.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return true;
  try {
    const key = await sha256Hex(`${CONTACT_IP_SALT || SUPABASE_SERVICE_ROLE_KEY}:${ip}`);
    const res = await deps.fetch(`${SUPABASE_URL}/rest/v1/rpc/contact_rate_limit_hit`, {
      method: "POST",
      signal: AbortSignal.timeout(4_000),
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      },
      body: JSON.stringify({ p_key: key, p_max: RATE_LIMIT.max, p_window_seconds: RATE_LIMIT.windowSeconds }),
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

export async function handleContact(req: Request, deps: Deps): Promise<Response> {
  const { env } = deps;
  const origin = req.headers.get("origin");
  const cors = corsHeaders(origin, env);

  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return json(405, { error: "Method not allowed." }, cors);
  // Browsers always send Origin on a cross-origin POST; refusing others keeps
  // the endpoint from being a free relay for scripts on other sites.
  if (!origin || !allowedOrigins(env).includes(origin)) return json(403, { error: "Origin not allowed." }, cors);

  const declared = Number(req.headers.get("content-length") ?? "0");
  if (declared > LIMITS.bodyBytes) return json(413, { error: "Message is too long." }, cors);
  const raw = await readLimited(req, LIMITS.bodyBytes);
  if (raw === null) return json(413, { error: "Message is too long." }, cors);

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return json(400, { error: "Invalid form data." }, cors);
  }

  const result = validateContact(body);
  if (!result.ok) {
    // Bots get the same answer as people, and nothing is sent.
    if (result.spam) return json(200, { ok: true }, cors);
    return json(400, { error: result.error }, cors);
  }

  if (!(await checkRateLimit(clientIp(req), deps))) {
    return json(429, { error: "Too many messages. Please wait a few minutes and try again." }, cors);
  }

  if (!env.RESEND_API_KEY) {
    deps.log?.("error", "RESEND_API_KEY is not set; contact message not delivered");
    return json(503, { error: "The contact form is not available right now. Please email contact@butwalhacks.com." }, cors);
  }

  const receivedAt = (deps.now?.() ?? new Date()).toISOString();
  const to = (env.CONTACT_TO || env.CONTACT_EMAIL || DEFAULT_CONTACT_TO)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const from = env.CONTACT_FROM || DEFAULT_CONTACT_FROM;
  const email = buildEmail(result.data, { from, to, receivedAt });
  const resendHeaders = { "Content-Type": "application/json", Authorization: `Bearer ${env.RESEND_API_KEY}` };

  const emailSend = deps.fetch("https://api.resend.com/emails", {
    method: "POST",
    signal: AbortSignal.timeout(8_000),
    headers: resendHeaders,
    body: JSON.stringify(email),
  });
  // The old production setup: a separate plain-text copy to the Slack
  // channel's "email to channel" address. Separate send, so a Slack bounce
  // never affects the team's copy.
  const slackEmailSend = env.SLACK_EMAIL_CHANNEL
    ? deps.fetch("https://api.resend.com/emails", {
        method: "POST",
        signal: AbortSignal.timeout(8_000),
        headers: resendHeaders,
        body: JSON.stringify(buildSlackEmail(result.data, { from, to: env.SLACK_EMAIL_CHANNEL.trim(), receivedAt })),
      })
    : Promise.resolve(null);
  const slackSend = env.SLACK_WEBHOOK_URL
    ? deps.fetch(env.SLACK_WEBHOOK_URL, {
        method: "POST",
        signal: AbortSignal.timeout(5_000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildSlackPayload(result.data, receivedAt)),
      })
    : Promise.resolve(null);

  // Independent: a Slack outage never blocks the email, and vice versa.
  const [emailRes, slackEmailRes, slackRes] = await Promise.allSettled([emailSend, slackEmailSend, slackSend]);

  const emailOk = emailRes.status === "fulfilled" && emailRes.value.ok;
  if (!emailOk) {
    deps.log?.("error", "resend delivery failed", {
      status: emailRes.status === "fulfilled" ? emailRes.value.status : "network",
    });
  }
  const sideChannels: [string | undefined, typeof slackRes, string][] = [
    [env.SLACK_EMAIL_CHANNEL, slackEmailRes, "slack channel email failed"],
    [env.SLACK_WEBHOOK_URL, slackRes, "slack webhook failed"],
  ];
  for (const [configured, res, msg] of sideChannels) {
    if (!configured) continue;
    if (!(res.status === "fulfilled" && res.value?.ok === true)) {
      deps.log?.("warn", msg, { status: res.status === "fulfilled" ? res.value?.status : "network" });
    }
  }

  if (!emailOk) {
    return json(502, { error: "We couldn't send your message. Please try again, or email contact@butwalhacks.com." }, cors);
  }
  deps.log?.("info", "contact message delivered", { topic: result.data.topic });
  return json(200, { ok: true }, cors);
}
