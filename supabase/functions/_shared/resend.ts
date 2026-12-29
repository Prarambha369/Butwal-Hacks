/**
 * The one way this project sends email, shared by the Edge Functions and the
 * app (my-app/src/lib/resend.ts). No Deno or npm imports.
 *
 * A temporary failure (network, timeout, 429, 5xx) is retried once with the
 * same Idempotency-Key, so Resend delivers the message at most once.
 */

export interface ResendEmail {
  from: string;
  to: string[];
  subject: string;
  html?: string;
  text?: string;
  reply_to?: string;
  /** `content` is base64; `content_id` is what the HTML points at with `cid:`. */
  attachments?: { filename: string; content: string; content_id?: string }[];
}

export interface SendOptions {
  apiKey: string;
  fetch?: typeof fetch;
  timeoutMs?: number;
  /** Pass a stable key when a later re-run must not send the same email again. */
  idempotencyKey?: string;
  retryDelayMs?: number;
}

export interface SendResult {
  ok: boolean;
  /** HTTP status of the last attempt; 0 when Resend was not reached. */
  status: number;
}

const MAX_RETRY_DELAY_MS = 3_000;

export async function sendEmail(email: ResendEmail, opts: SendOptions): Promise<SendResult> {
  const { apiKey, timeoutMs = 8_000, retryDelayMs = 600 } = opts;
  const doFetch = opts.fetch ?? fetch;
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${apiKey}`,
    "Idempotency-Key": opts.idempotencyKey ?? crypto.randomUUID(),
  };
  const body = JSON.stringify(email);

  let status = 0;
  for (let attempt = 0; attempt < 2; attempt++) {
    let wait = retryDelayMs;
    try {
      const res = await doFetch("https://api.resend.com/emails", {
        method: "POST",
        signal: AbortSignal.timeout(timeoutMs),
        headers,
        body,
      });
      if (res.ok) return { ok: true, status: res.status };
      status = res.status;
      // Anything else (bad key, unverified sender, bad address) fails the same way twice.
      if (status !== 429 && status < 500) break;
      const after = Number(res.headers.get("retry-after")) * 1000;
      if (after > 0) wait = Math.min(after, MAX_RETRY_DELAY_MS);
    } catch {
      status = 0;
    }
    if (attempt === 0) await new Promise((r) => setTimeout(r, wait));
  }
  return { ok: false, status };
}
