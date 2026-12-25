/**
 * Problem reports and crash reports from www, the calendar and the app,
 * delivered to Slack. No session and no database row: the report is posted
 * to the incoming webhook, or emailed to the channel address if that fails.
 *
 * Nothing about who the person is comes from the browser. The only address
 * kept is the one typed into the optional email field.
 */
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

export const DEFAULT_ALLOWED_ORIGINS = [
  "https://www.butwalhacks.com",
  "https://calendar.butwalhacks.com",
  "https://app.butwalhacks.com",
];
const DEFAULT_FROM = "Butwal Hacks <notifications@mail.butwalhacks.com>";
export const LIMITS = { message: { min: 3, max: 2000 }, bodyBytes: 16_384 } as const;
export const RATE = {
  report: { max: 5, windowSeconds: 600 },
  crashPerIp: { max: 10, windowSeconds: 600 },
  sameCrash: { max: 1, windowSeconds: 3600 },
  allCrashes: { max: 20, windowSeconds: 3600 },
} as const;

/** A long mix of letters and digits that is not a readable slug. */
function looksSecret(s: string): boolean {
  if (s.length < 20 || !/\d/.test(s) || !/[a-z]/i.test(s)) return false;
  return !s.split("-").every((part) => /^([a-z]{1,14}|\d{1,4})$/.test(part));
}

/** Origin and path only, with tokens and addresses in the path removed. */
export function scrubUrl(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return "";
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return "";
  const parts = url.pathname.split("/");
  const path = parts.map((part, i) => {
    if (/@|%40/i.test(part)) return "[email]";
    if (part && /^(claim|invite|join|reset)$/.test(parts[i - 1] ?? "")) return "[redacted]";
    return looksSecret(part) ? "[redacted]" : part;
  });
  return `${url.origin}${path.join("/")}`;
}

/** Removes query strings, hashes, tokens, claim links and email addresses from free text. */
export function scrub(text: string): string {
  return text
    .replace(/https?:\/\/[^\s<>"')\]]+/g, (u) => scrubUrl(u) || "[link]")
    .replace(/[^\s@<>()"']+(@|%40)[a-z0-9.-]+\.[a-z]{2,}/gi, "[email]")
    .replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, "[redacted]")
    .replace(/\bbearer\s+\S+/gi, "Bearer [redacted]")
    .replace(/\/(claim|invite|join|reset)\/(?!\[)[^\s/?#"']+/g, "/$1/[redacted]")
    .replace(/[?#][^\s"'?#]*=[^\s"']*/g, "")
    .replace(/\b([\w-]*(token|secret|password|passwd|key|code|session|signature))=[^\s&"']+/gi, "$1=[redacted]")
    .replace(/[\w-]{20,}/g, (w) => (looksSecret(w) ? "[redacted]" : w));
}

export interface Report {
  kind: "report" | "crash";
  message: string;
  email: string;
  digest: string;
  page: string;
  browser: string;
  screen: string;
}

export type Parsed = { ok: true; data: Report } | { ok: false; spam?: boolean; error: string };

export function parseReport(input: unknown): Parsed {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { ok: false, error: "Invalid report." };
  }
  const raw = input as Record<string, unknown>;
  if (typeof raw.website === "string" && raw.website.trim() !== "") return { ok: false, spam: true, error: "spam" };

  const kind = raw.kind === "crash" ? "crash" : "report";
  let message = clean(raw.message, false);
  if (kind === "crash") message = message.slice(0, 1000) || "Unknown error";
  else if (message.length < LIMITS.message.min || message.length > LIMITS.message.max) {
    return { ok: false, error: `Describe the problem in ${LIMITS.message.min} to ${LIMITS.message.max} characters.` };
  }
  const email = kind === "report" ? clean(raw.email, true) : "";
  if (email && (email.length > 254 || !EMAIL_RE.test(email))) {
    return { ok: false, error: "Enter a valid email address, or leave it empty." };
  }
  const screen = clean(raw.screen, true);
  return {
    ok: true,
    data: {
      kind,
      message: scrub(message),
      email,
      digest: clean(raw.digest, true).replace(/[^\w-]/g, "").slice(0, 40),
      page: scrubUrl(clean(raw.page, true).slice(0, 500)) || "unknown",
      browser: scrub(clean(raw.userAgent, true).slice(0, 250)) || "unknown",
      screen: /^\d{1,5}x\d{1,5}$/.test(screen) ? screen : "unknown",
    },
  };
}

function lines(r: Report, time: string, esc: (s: string) => string): string {
  return [
    r.kind === "crash" ? "Crash on the site" : "Problem report",
    `> ${esc(r.message).replace(/\n/g, "\n> ")}`,
    `Page: ${esc(r.page)}`,
    `Browser: ${esc(r.browser)}`,
    `Screen: ${r.screen}`,
    `Time: ${time}`,
    ...(r.digest ? [`Error digest: ${r.digest}`] : []),
    ...(r.email ? [`Reply to: ${esc(r.email)}`] : []),
  ].join("\n");
}

export function buildSlackPayload(r: Report, time: string) {
  return { text: lines(r, time, escapeSlack), unfurl_links: false, unfurl_media: false };
}

export interface ReportEnv {
  SLACK_WEBHOOK_URL?: string;
  SLACK_EMAIL_CHANNEL?: string;
  RESEND_API_KEY?: string;
  CONTACT_FROM?: string;
  CONTACT_ALLOWED_ORIGINS?: string;
  CONTACT_IP_SALT?: string;
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
}

export interface Deps {
  env: ReportEnv;
  fetch: typeof fetch;
  now?: () => Date;
  log?: Log;
  retryDelayMs?: number;
}

/** True once Slack's webhook, or failing that the channel's email address, has accepted it. */
async function deliver(r: Report, deps: Deps): Promise<boolean> {
  const { env } = deps;
  const time = (deps.now?.() ?? new Date()).toISOString();
  if (env.SLACK_WEBHOOK_URL) {
    try {
      const res = await deps.fetch(env.SLACK_WEBHOOK_URL, {
        method: "POST",
        signal: AbortSignal.timeout(5_000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildSlackPayload(r, time)),
      });
      if (res.ok) return true;
      deps.log?.("warn", "slack webhook failed", { status: res.status });
    } catch {
      deps.log?.("warn", "slack webhook failed", { status: "network" });
    }
  }
  if (!env.SLACK_EMAIL_CHANNEL || !env.RESEND_API_KEY) return false;
  const res = await sendEmail(
    {
      from: env.CONTACT_FROM || DEFAULT_FROM,
      to: [env.SLACK_EMAIL_CHANNEL.trim()],
      subject: r.kind === "crash" ? "[Crash] butwalhacks.com" : "[Problem report] butwalhacks.com",
      text: lines(r, time, defuseMentions),
    },
    { apiKey: env.RESEND_API_KEY, fetch: deps.fetch, retryDelayMs: deps.retryDelayMs },
  );
  if (!res.ok) deps.log?.("error", "slack channel email failed", { status: res.status });
  return res.ok;
}

export async function handleReport(req: Request, deps: Deps): Promise<Response> {
  const origin = req.headers.get("origin");
  const allowed = withExtraOrigins(DEFAULT_ALLOWED_ORIGINS, deps.env.CONTACT_ALLOWED_ORIGINS);
  const cors = corsHeaders(origin, allowed);

  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return json(405, { error: "Method not allowed." }, cors);
  if (!origin || !allowed.includes(origin)) return json(403, { error: "Origin not allowed." }, cors);

  const tooLong = () => json(413, { error: "Report is too long." }, cors);
  if (Number(req.headers.get("content-length") ?? "0") > LIMITS.bodyBytes) return tooLong();
  const raw = await readLimited(req, LIMITS.bodyBytes);
  if (raw === null) return tooLong();
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return json(400, { error: "Invalid report." }, cors);
  }

  const parsed = parseReport(body);
  if (!parsed.ok) {
    if (parsed.spam) return json(200, { ok: true }, cors);
    return json(400, { error: parsed.error }, cors);
  }
  const report = parsed.data;
  const ip = clientIp(req);
  const tooMany = () => json(429, { error: "Too many reports. Please wait a few minutes and try again." }, cors);

  if (report.kind === "crash") {
    if (!(await underLimit(`crash:${ip}`, RATE.crashPerIp, deps))) return tooMany();
    // shortcut: the hour is counted before delivery, so a crash whose send fails is not retried until it ends.
    const fingerprint = `${origin}:${report.message.replace(/\d+/g, "#")}`;
    if (!(await underLimit(`same-crash:${fingerprint}`, RATE.sameCrash, deps))) return json(200, { ok: true }, cors);
    if (!(await underLimit("all-crashes", RATE.allCrashes, deps))) return tooMany();
  } else if (!(await underLimit(`report:${ip}`, RATE.report, deps))) {
    return tooMany();
  }

  if (!(await deliver(report, deps))) {
    const configured = deps.env.SLACK_WEBHOOK_URL || (deps.env.SLACK_EMAIL_CHANNEL && deps.env.RESEND_API_KEY);
    if (!configured) deps.log?.("error", "no delivery route is configured");
    return json(
      configured ? 502 : 503,
      { error: "We couldn't send your report. Please try again, or email contact@butwalhacks.com." },
      cors,
    );
  }
  deps.log?.("info", "report delivered", { kind: report.kind });
  return json(200, { ok: true }, cors);
}
