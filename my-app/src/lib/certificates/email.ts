import { sendResendEmail } from "@/lib/resend";
import { logger } from "@/lib/logger";
import { APP_URL, SITE_URL } from "@/lib/constants";
import { escapeHtml } from "@/lib/validation";

/**
 * Certificate delivery email.
 *
 * Deliberately NOT a PDF attachment. Two reasons:
 *
 *  1. Resend's attachment path is not what we want here, and a personalised
 *     PDF per recipient is better generated on demand from the template than
 *     rendered at send time — a template fix then applies to every message
 *     still queued, instead of leaving stale artwork inside sent mail.
 *  2. The link is the durable artefact. An emailed PDF is a file that can be
 *     forwarded, edited and re-uploaded; a link to a signed verification page
 *     stays checkable forever and reflects revocation.
 *
 * The existing `lib/ghost-marker-email.ts` attaches a PDF, so this is a
 * deliberate difference rather than an oversight.
 */

const FROM = "Butwal Hacks <notifications@mail.butwalhacks.com>";
const REPLY_TO = "contact@butwalhacks.com";

type CertificateEmailInput = {
  to: string;
  name?: string | null;
  verifyUrl: string;
  eventId?: string;
  eventTitle?: string | null;
  certificateId?: string;
  certificateNumber?: string | null;
  award?: string | null;
  linkedInUrl?: string | null;
  /** False when the profile on this certificate has not been claimed yet. */
  isClaimed?: boolean;
};

type CertificateEmailResult = { ok: boolean; error?: string; status?: number };

/**
 * Normal sign-in on the app host, with the recipient address prefilled and the
 * certificates page as the return destination. The claim runs in the dashboard
 * layout, not on /verify, so returning to the certificate alone would leave the
 * profile unclaimed (and an unverified login would never reach the verification
 * message). Auth0's SDK only accepts a same-origin returnTo.
 */
function signInUrlFor(to: string): string {
  const url = new URL("/auth/login", APP_URL);
  url.searchParams.set("login_hint", to);
  url.searchParams.set("returnTo", "/dashboard/hacker/certificates");
  return url.toString();
}

function buildCertificateEmail(input: CertificateEmailInput): {
  subject: string;
  html: string;
  text: string;
} {
  const greetingName = input.name?.trim();
  const certificateName = greetingName || "Not set";
  const certNumber = input.certificateNumber?.trim() || null;
  const award = input.award?.trim() || "";
  const eventTitle = input.eventTitle?.trim() || "";
  const introText = award
    ? eventTitle
      ? `You won ${award} at ${eventTitle}. Your certificate is ready.`
      : "Your certificate is ready."
    : "Your certificate of participation is ready.";
  const introHtml = award
    ? eventTitle
      ? `You won ${escapeHtml(award)} at ${escapeHtml(eventTitle)}. Your certificate is ready.`
      : "Your certificate is ready."
    : "Your certificate of participation is ready.";
  const rawLinkedInUrl = input.linkedInUrl?.trim() || "";
  const linkedInUrl = rawLinkedInUrl.startsWith("https://www.linkedin.com/profile/add?")
    ? rawLinkedInUrl
    : null;
  const subject = "Your Butwal Hacks certificate";
  const needsClaim = input.isClaimed === false;
  const signInUrl = needsClaim ? signInUrlFor(input.to) : "";
  const claimHtml = needsClaim
    ? `
                <div style="margin:0 0 24px;padding:16px 18px;background:#fef2f2;border:1px solid #fecaca;border-radius:12px;">
                  <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#1c1917;">
                    Your Butwal Hacks account is ready with your team and project. Sign in with the
                    email address this message was sent to (<strong>${escapeHtml(input.to)}</strong>)
                    to claim your profile and see your certificate.
                  </p>
                  <p style="margin:0;">
                    <a href="${escapeHtml(signInUrl)}"
                       style="display:inline-block;background:#fe0000;color:#ffffff;text-decoration:none;font-size:14px;font-weight:700;padding:11px 20px;border-radius:999px;">
                      Sign in to claim your certificate
                    </a>
                  </p>
                  <p style="margin:12px 0 0;font-size:12px;word-break:break-all;">
                    <a href="${escapeHtml(signInUrl)}" style="color:#b91c1c;">${escapeHtml(signInUrl)}</a>
                  </p>
                </div>`
    : "";

  const html = `<!doctype html>
<html>
  <head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
  <body style="margin:0;padding:0;background:#faf9f8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf9f8;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e7e5e4;">
            <tr>
              <td style="background:#fe0000;padding:20px 28px;">
                <span style="color:#ffffff;font-size:18px;font-weight:800;letter-spacing:-0.02em;">Butwal Hacks</span>
              </td>
            </tr>
            <tr>
              <td style="padding:28px;">
                <h1 style="margin:0 0 16px;font-size:20px;line-height:1.3;color:#1c1917;">
                  ${greetingName ? `Congratulations, ${escapeHtml(greetingName)}` : "Congratulations"}
                </h1>
                <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#44403c;">
                  ${introHtml} Anyone can confirm it is genuine using the
                  link below &mdash; no account or sign-in needed.
                </p>${claimHtml}
                <p style="margin:0 0 24px;">
                  <a href="${escapeHtml(input.verifyUrl)}"
                     style="display:inline-block;background:#fe0000;color:#ffffff;text-decoration:none;font-size:15px;font-weight:700;padding:12px 22px;border-radius:999px;">
                    View my certificate
                  </a>${linkedInUrl ? `
                  <a href="${escapeHtml(linkedInUrl)}"
                     target="_blank"
                     rel="noopener noreferrer"
                     style="display:inline-block;margin-left:10px;background:#ffffff;color:#1c1917;text-decoration:none;font-size:14px;font-weight:700;padding:11px 20px;border-radius:999px;border:1px solid #d6d3d1;">
                    Add to LinkedIn
                  </a>` : ""}
                </p>
                <p style="margin:0 0 8px;font-size:12px;color:#78716c;">
                  If the button does not work, copy this address into your browser:
                </p>
                <p style="margin:0 0 24px;font-size:12px;word-break:break-all;">
                  <a href="${escapeHtml(input.verifyUrl)}" style="color:#b91c1c;">${escapeHtml(input.verifyUrl)}</a>
                </p>
                <p style="margin:0 0 20px;font-size:13px;line-height:1.6;color:#44403c;">
                  Certificate name: <strong>${escapeHtml(certificateName)}</strong>. If this name is wrong,
                  reply to this email with the correct one.
                </p>${certNumber ? `
                <p style="margin:0 0 20px;font-size:13px;line-height:1.6;color:#44403c;">
                  Certificate ID: <strong>${escapeHtml(certNumber)}</strong>
                </p>` : ""}
                <p style="margin:0;font-size:12px;line-height:1.6;color:#78716c;">
                  Keep this link. It is the permanent record of your award, and it will show the
                  certificate as revoked if we ever have to withdraw it.
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 28px;background:#f5f5f4;border-top:1px solid #e7e5e4;">
                <p style="margin:0;font-size:11px;color:#a8a29e;">
                  Butwal Hacks &middot; ${escapeHtml(SITE_URL)}
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = [
    greetingName ? `Congratulations, ${greetingName}` : "Congratulations",
    "",
    `${introText} Anyone can confirm it is genuine`,
    "using the link below — no account or sign-in needed.",
    "",
    ...(needsClaim
      ? [
          "Your Butwal Hacks account is ready with your team and project. Sign in with",
          `the email address this message was sent to (${input.to}) to claim your profile`,
          "and see your certificate:",
          "",
          "Sign in to claim your certificate:",
          signInUrl,
          "",
        ]
      : []),
    input.verifyUrl,
    ...(linkedInUrl ? ["", `Add to LinkedIn: ${linkedInUrl}`] : []),
    "",
    `Certificate name: ${certificateName}. If this name is wrong, reply to this email with the correct one.`,
    ...(certNumber ? [`Certificate ID: ${certNumber}`] : []),
    "",
    "Keep this link. It is the permanent record of your award.",
    "",
    `Butwal Hacks · ${SITE_URL}`,
  ].join("\n");

  return { subject, html, text };
}

export async function sendCertificateEmail(
  input: CertificateEmailInput,
): Promise<CertificateEmailResult> {
  if (!input.to || !input.to.includes("@")) {
    return { ok: false, error: "recipient has no usable email address" };
  }

  const { subject, html, text } = buildCertificateEmail(input);

  const res = await sendResendEmail(
    { from: FROM, to: [input.to], subject, html, text, reply_to: REPLY_TO },
    {
      timeoutMs: 10_000,
      label: "certificate",
      // Running the batch again within a day cannot mail the same certificate twice.
      ...(input.certificateId ? { idempotencyKey: `certificate/${input.certificateId}` } : {}),
    },
  );

  if (!res.ok) {
    // The certificate id, never the address. Recipient addresses are personal
    // data: writing them to application logs copies them out of the delivery
    // system into a different access and retention domain, and a bulk run with
    // many failures wrote all of them. CWE-532.
    logger.warn("[certificate] resend rejected", {
      certificateId: input.certificateId ?? null,
      status: res.status,
    });
    return {
      ok: false,
      status: res.status,
      error: res.status === 0 ? "email transport unavailable or timed out" : `email rejected: ${res.status}`,
    };
  }

  return { ok: true, status: res.status };
}
