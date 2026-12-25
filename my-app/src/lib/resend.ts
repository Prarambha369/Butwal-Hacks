import { logger } from "@/lib/logger";
import { type ResendEmail, sendEmail } from "../../../supabase/functions/_shared/resend";

/**
 * sendResendEmail: every server-side email in the app, on the sender shared
 * with the Edge Functions (one retry, never delivered twice).
 *
 * Never throws. Logs the label and status only, never addresses or text.
 */
export async function sendResendEmail(
  email: ResendEmail,
  opts: { timeoutMs?: number; label?: string; idempotencyKey?: string } = {},
): Promise<{ ok: boolean; status: number }> {
  const { timeoutMs = 5_000, label = "resend", idempotencyKey } = opts;
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return { ok: false, status: 0 };

  const res = await sendEmail(email, { apiKey, timeoutMs, idempotencyKey });
  if (!res.ok) logger.warn(`[${label}] send failed`, res.status);
  return res;
}
