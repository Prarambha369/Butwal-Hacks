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

import {
  clean,
  clientIp,
  corsHeaders,
  defuseMentions,
  EMAIL_RE,
  escapeSlack,
  json,
  type Log,
  readLimited,
  underLimit,
  withExtraOrigins,
} from "../_shared/http.ts";
import { sendEmail } from "../_shared/resend.ts";

export { clientIp, defuseMentions, escapeSlack, readLimited };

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
  log?: Log;
  retryDelayMs?: number;
}

export function allowedOrigins(env: ContactEnv): string[] {
  return withExtraOrigins(DEFAULT_ALLOWED_ORIGINS, env.CONTACT_ALLOWED_ORIGINS);
}

export function checkRateLimit(ip: string, deps: Deps): Promise<boolean> {
  return underLimit(ip, RATE_LIMIT, deps);
}

export async function handleContact(req: Request, deps: Deps): Promise<Response> {
  const { env } = deps;
  const origin = req.headers.get("origin");
  const cors = corsHeaders(origin, allowedOrigins(env));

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
  const send = (email: Parameters<typeof sendEmail>[0]) =>
    sendEmail(email, { apiKey: env.RESEND_API_KEY as string, fetch: deps.fetch, retryDelayMs: deps.retryDelayMs });

  const emailSend = send(buildEmail(result.data, { from, to, receivedAt }));
  // The old production setup: a separate plain-text copy to the Slack
  // channel's "email to channel" address. Separate send, so a Slack bounce
  // never affects the team's copy.
  const slackEmailSend = env.SLACK_EMAIL_CHANNEL
    ? send(buildSlackEmail(result.data, { from, to: env.SLACK_EMAIL_CHANNEL.trim(), receivedAt }))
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
  const sideChannels: [string | undefined, PromiseSettledResult<{ ok: boolean; status: number } | null>, string][] = [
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
