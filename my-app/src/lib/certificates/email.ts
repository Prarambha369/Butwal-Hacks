import { sendResendEmail } from "@/lib/resend";
import { logger } from "@/lib/logger";
import { APP_URL, SITE_URL } from "@/lib/constants";
import { escapeHtml } from "@/lib/validation";
import { renderEmailPreview } from "./email-preview";
import { formatHackdayTeam } from "./hackday-2026";

/**
 * Certificate delivery email.
 *
 * Claim first: it carries no verification link, certificate ID, PDF or LinkedIn
 * link. Its one button claims the profile (or, once claimed, opens the
 * Certificates page). The small preview travels inside the message (CID), so
 * nothing personal sits at a public URL.
 */

const FROM = "Butwal Hacks <notifications@mail.butwalhacks.com>";
const REPLY_TO = "contact@butwalhacks.com";
const CERTIFICATES_PATH = "/dashboard/hacker/certificates";
const PREVIEW_ID = "certificate-preview";
/** 15 January 2027, Nepal time: the hackathon has started, so stop inviting. */
const INVITATION_ENDS = Date.parse("2027-01-15T00:00:00+05:45");
const NEW_YEAR = Date.parse("2027-01-01T00:00:00+05:45");
const NEW_YEAR_WISH = ["Happy New Year in advance", " from all of us at Butwal Hacks. We hope to build with you again in 2027."];
const REGISTER_URL =
  "https://registration.cyberutsav.com/butwal?utm_source=butwalhacks&utm_medium=email&utm_campaign=lumbini_registration&utm_content=hackday_certificate";

/** HackDay Butwal only, keyed by the award exactly as the certificate stores it. */
const HACKDAY_PRIZES: Record<string, string[]> = {
  "1st Prize": ["Rs. 11,111 in cash", "3 months of ElevenLabs Pro for each team member", "Resources and event swag"],
  "2nd Prize": ["Rs. 7,777 in cash", "Resources and event swag"],
  "3rd Prize": ["Rs. 3,333 in cash", "Resources and event swag"],
  "Best Use of Gemini API": ["Google swag"],
  "Best Project Built with ElevenLabs": ["6 months of ElevenLabs Scale for each team member"],
};
const HACKDAY_EVERY_TEAM = ["3 months of ElevenLabs Creator", "A .xyz domain for your project (up to $10)"];

const TOP_SPONSORS = [
  ["ican", "iCAN Education Services"],
  ["mlh-color", "Major League Hacking"],
  ["google-gemini", "Google Gemini"],
  ["elevenlabs-black", "ElevenLabs"],
];
const MORE_SPONSORS = [
  ["al-qayyoom-biryani", "Al Qayyoom Biryani"],
  ["al-habibi", "Al-Habibi"],
  ["singapore-beverages", "Singapore Beverages Nepal"],
  ["lumbini-world-school", "Lumbini World School"],
  ["notion", "Notion"],
  ["xyz", "gen.xyz"],
  ["nayan-eye-care", "Nayan Eye Care Center"],
  ["lumbini-lions", "Lumbini Lions"],
];

type CertificateEmailInput = {
  to: string;
  name?: string | null;
  eventId?: string;
  eventTitle?: string | null;
  certificateId?: string;
  certificateNumber?: string | null;
  award?: string | null;
  teamName?: string | null;
  /** "hackday-2026" is HackDay Butwal: its prizes, sponsors and preview. */
  design?: string | null;
  issueDate?: string;
  /** False when the profile on this certificate has not been claimed yet. */
  isClaimed?: boolean;
};

type CertificateEmailResult = { ok: boolean; error?: string; status?: number };

function appUrl(path: string, params: Record<string, string>): string {
  const url = new URL(path, APP_URL);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  return url.toString();
}

const bold = (value: string) => `<b>${escapeHtml(value)}</b>`;
const image = (name: string) => `${SITE_URL}/email/${name}.png`;
const H2 = 'style="margin:0 0 8px;font-size:17px"';
const BUTTON = "display:inline-block;padding:13px 22px;border-radius:8px;font-size:15px;font-weight:700;text-decoration:none;";

const list = (items: string[]) =>
  `<ul style="margin:0 0 10px;padding-left:20px;font-size:15px;line-height:1.65">${items.map((i) => `<li>${escapeHtml(i)}</li>`).join("")}</ul>`;

const sponsorRow = (sponsors: string[][], width: number, padding: string) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="table-layout:fixed"><tr>${sponsors
    .map(
      ([file, alt]) =>
        `<td style="padding:${padding};text-align:center;vertical-align:middle"><img src="${image(file)}" alt="${alt}" width="${width}" style="display:block;width:100%;max-width:${width}px;height:auto;margin:0 auto"></td>`,
    )
    .join("")}</tr></table>`;

function buildCertificateEmail(input: CertificateEmailInput, hasPreview: boolean, now = Date.now()) {
  const to = input.to;
  const fullName = input.name?.trim() ?? "";
  const first = fullName.split(/\s+/)[0];
  const award = input.award?.trim() ?? "";
  const team = input.teamName?.trim() ?? "";
  const event = input.eventTitle?.replace(/\s+/g, " ").trim() ?? "";
  const hackday = input.design === "hackday-2026";
  const claimed = input.isClaimed === true;
  const gmail = /@(gmail|googlemail)\.com$/i.test(to);
  const invite = now < INVITATION_ENDS;
  const newYear = now < NEW_YEAR;

  const subject = hackday
    ? "Your HackDay Butwal certificate is here (sorry it is late)"
    : `Your ${event ? `${event} ` : ""}certificate is here`;
  const headline = first ? `${first}, your certificate is here` : "Your certificate is here";

  // Each line is [text, bold, text, ...] so HTML and plain text cannot drift.
  const where = hackday ? "HackDay Butwal" : event || "our event";
  const line: string[] = award
    ? ["You won ", award, ` at ${where}${hackday && team ? ` with ${formatHackdayTeam(team)}` : ""}. Congratulations, you earned it.`]
    : hackday
      ? team
        ? ["You built with ", team, " at HackDay Butwal on 17 January 2026. Thank you for being part of it."]
        : ["You were at ", "HackDay Butwal", " on 17 January 2026. Thank you for being part of it."]
      : ["You took part in ", where, ". Thank you for being part of it."];

  // Awards are free text: "constructor" must not find an inherited property.
  const won = hackday && Object.hasOwn(HACKDAY_PRIZES, award) ? HACKDAY_PRIZES[award] : undefined;

  const claimUrl = claimed
    ? appUrl(CERTIFICATES_PATH, {})
    : appUrl("/auth/login", {
        ...(gmail ? { connection: "google-oauth2" } : { screen_hint: "signup" }),
        login_hint: to,
        returnTo: CERTIFICATES_PATH,
      });
  const passwordUrl = !claimed && gmail ? appUrl("/auth/login", { screen_hint: "signup", login_hint: to, returnTo: CERTIFICATES_PATH }) : "";
  const buttonLabel = claimed ? "Open my certificates" : "Claim my certificate";
  const boxTitle = claimed ? "View, download and share it" : "Claim it to view, download and share it";
  const boxIntro = claimed
    ? "It is on the Certificates page of your Butwal Hacks (BH) account. Sign in to view it, download the PDF or add it to LinkedIn."
    : `To claim your certificate you need a Butwal Hacks (BH) account. We have prepared one${hackday && team ? " with your team and project" : " for you"}, and it is waiting for you.`;
  const steps: string[][] = claimed
    ? []
    : [
        ["Press ", buttonLabel, "."],
        gmail
          ? ["Pick ", to, " in Google. It must be this address."]
          : ["Sign up with ", to, " and a password, then open the email we send you to verify it. It must be this address."],
        [`${gmail ? "Your certificate opens" : "Sign in again and your certificate opens"}. View it, download the PDF or add it to LinkedIn.`],
      ];
  const afterButton = claimed ? "" : "Already have a BH account with this email? Just sign in.";

  const dataUse = hackday
    ? "we used your name, email, team and project from HackDay to prepare this certificate and account."
    : "we used your name and email from your registration to prepare this certificate.";
  const visibility = `${claimed ? "Anyone" : "After you claim it, anyone"} with your certificate link can see your name${hackday ? ", team and prize" : " and award"}.`;
  const publicProfile = hackday
    ? ` Your Butwal Hacks profile, with your name, team and project, is public. You can make it private in your profile${claimed ? "" : " after you claim it"}.`
    : "";
  const data = `${dataUse} ${visibility}${publicProfile} Questions, or want it taken down? Reply to this email.`;
  const why = hackday
    ? "You got this because you checked in at HackDay Butwal on 17 January 2026."
    : `You got this because a certificate was issued to you${event ? ` for ${event}` : ""}.`;
  const apology = "You should have had this months ago. We are a small team, and getting the digital certificates right took us far too long. Thank you for waiting.";
  const previewNote = claimed ? "A small preview." : "A small preview. Claim it to get the full certificate.";
  const nameCheck = "If that is wrong, reply with the correct spelling and we will fix it.";
  const invitation = [
    "You are invited to ",
    "Cyberutsav Lumbini",
    ", a free 3-day student hackathon on 15 to 17 January 2027 at Lumbini World School. Bring a team of three. The winning team goes to the Grand Finale in Kathmandu.",
  ];

  const marked = (parts: string[]) => parts.map((p, i) => (i % 2 ? bold(p) : escapeHtml(p))).join("");
  const row = (content: string, style = "padding:22px 24px 0") => `<tr><td style="${style}">${content}</td></tr>`;
  const beside = (content: string, img: string, width: string, alt = "") =>
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:20px 8px 20px 20px;vertical-align:middle">${content}</td><td width="${width}" style="vertical-align:bottom;padding-right:12px"><img src="${image(img)}" alt="${alt}" style="display:block;width:100%;max-width:180px;height:auto;margin-left:auto"></td></tr></table>`;

  const perks = hackday
    ? row(
        `${won ? `<h2 ${H2}>What your team won</h2>${list(won)}<p style="margin:0 0 4px;font-size:15px"><b>And like every team, you got</b></p>` : `<h2 ${H2}>What every team got</h2>`}${list(HACKDAY_EVERY_TEAM)}<p style="margin:0;font-size:15px">We hope you claimed all of it in time.</p>`,
      )
    : "";

  const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;padding:12px;background:#e7e5e4;font-family:-apple-system,'Segoe UI',Roboto,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#ffffff;border-collapse:collapse;color:#1c1917">
${hackday ? row(`<b>Sorry, this is late.</b> ${apology}`, "background:#1c1917;color:#ffffff;padding:14px 24px;font-size:14px;line-height:1.55") : ""}
${row(
  `<img src="${image("butwal-hacks")}" alt="" width="36" height="36" style="vertical-align:middle;border-radius:6px"> <b style="font-size:16px;vertical-align:middle;margin-left:6px">Butwal Hacks</b>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:14px 12px 20px 0;vertical-align:middle"><h1 style="margin:0 0 10px;font-size:26px;line-height:1.2">${escapeHtml(headline)}</h1><p style="margin:0;font-size:15px;line-height:1.55;color:#44403c">${marked(line)}</p></td><td width="34%" style="vertical-align:bottom"><img src="${image(award ? "ballu-jump" : "ballu-wave")}" alt="Mr Ballu, the Butwal Hacks bear" style="display:block;width:100%;max-width:180px;height:auto;margin-left:auto"></td></tr></table>`,
  "background:#fff3dc;padding:20px 24px 0",
)}
${perks}
${
  hasPreview
    ? row(
        `<img src="cid:${PREVIEW_ID}" alt="Small preview of the certificate${fullName ? ` for ${escapeHtml(fullName)}` : ""}" width="340" style="display:block;width:100%;max-width:340px;height:auto;margin:0 auto 8px;border:1px solid #e7e5e4"><span style="font-size:13px;color:#57534e">${previewNote}</span>`,
        "padding:22px 24px 0;text-align:center",
      )
    : ""
}
${row(
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fff3dc"><tr><td>${beside(
    `<h2 style="margin:0 0 8px;font-size:19px">${boxTitle}</h2><p style="margin:0 0 12px;font-size:15px;line-height:1.55">${boxIntro}</p>${
      steps.length ? `<ol style="margin:0 0 16px;padding-left:20px;font-size:15px;line-height:1.7">${steps.map((s) => `<li>${marked(s)}</li>`).join("")}</ol>` : ""
    }<a href="${escapeHtml(claimUrl)}" style="${BUTTON}background:#d7141a;color:#ffffff">${buttonLabel}</a>${
      passwordUrl ? `<p style="margin:8px 0 0;font-size:13px"><a href="${escapeHtml(passwordUrl)}" style="color:#57534e">Use a password instead</a></p>` : ""
    }${afterButton ? `<p style="margin:8px 0 0;font-size:13px;line-height:1.55;color:#57534e">${afterButton}</p>` : ""}`,
    "ballu-laptop",
    "26%",
  )}</td></tr></table>`,
  "padding:22px 24px 0",
)}
${fullName ? row(`<p style="margin:0"><b>Is your name right?</b> The certificate says ${bold(fullName)}. ${nameCheck}</p>`, "padding:22px 24px 16px;font-size:14px;line-height:1.6;color:#44403c") : ""}
${newYear ? row(`<p style="margin:0"><b>${NEW_YEAR_WISH[0]}</b>${NEW_YEAR_WISH[1]}</p>`, "padding:0 24px 16px;font-size:15px;line-height:1.6;text-align:center") : ""}
${
  hackday
    ? row(
        `<h2 style="margin:0 0 8px;font-size:16px">HackDay Butwal was made possible with</h2>${sponsorRow(TOP_SPONSORS, 92, "2px 6px")}${sponsorRow(MORE_SPONSORS, 52, "6px 3px 0")}`,
        "padding:14px 24px 12px;border-top:1px solid #e7e5e4",
      )
    : ""
}
${
  invite
    ? row(
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#1c1917;color:#ffffff"><tr><td>${beside(
          `<h2 style="margin:0 0 8px;font-size:19px;color:#ffffff">Build with us again?</h2><p style="margin:0 0 14px;font-size:15px;line-height:1.55">${marked(invitation)}</p><a href="${escapeHtml(REGISTER_URL)}" style="${BUTTON}background:#ffffff;color:#1c1917">Register free</a>`,
          "ballu-flag",
          "28%",
        )}</td></tr></table>`,
        "padding:8px 24px 24px",
      )
    : ""
}
${row(
  `<p style="margin:0 0 8px"><b>Your data:</b> ${escapeHtml(data)}</p><p style="margin:0 0 8px">${escapeHtml(why)}</p><p style="margin:0"><a href="${SITE_URL}/policies/privacy" style="color:#57534e">Privacy Policy</a> &nbsp; <a href="${SITE_URL}/legal/terms" style="color:#57534e">Terms</a> &nbsp; ${REPLY_TO}</p>`,
  "padding:18px 24px;background:#f5f5f4;font-size:12px;line-height:1.6;color:#57534e",
)}
</table>
</body>
</html>`;

  const text = [
    ...(hackday ? [`Sorry, this is late. ${apology}`, ""] : []),
    headline,
    "",
    line.join(""),
    "",
    ...(hackday
      ? [
          ...(won ? ["What your team won", ...won.map((i) => `- ${i}`), "", "And like every team, you got"] : ["What every team got"]),
          ...HACKDAY_EVERY_TEAM.map((i) => `- ${i}`),
          "We hope you claimed all of it in time.",
          "",
        ]
      : []),
    boxTitle,
    boxIntro,
    ...steps.map((s, i) => `${i + 1}. ${s.join("")}`),
    "",
    `${buttonLabel}: ${claimUrl}`,
    ...(passwordUrl ? [`Use a password instead: ${passwordUrl}`] : []),
    ...(afterButton ? [afterButton] : []),
    "",
    ...(fullName ? [`Is your name right? The certificate says ${fullName}. ${nameCheck}`, ""] : []),
    ...(newYear ? [NEW_YEAR_WISH.join(""), ""] : []),
    ...(hackday
      ? [`HackDay Butwal was made possible with: ${[...TOP_SPONSORS, ...MORE_SPONSORS].map(([, name]) => name).join(", ")}.`, ""]
      : []),
    ...(invite ? ["Build with us again?", invitation.join(""), `Register free: ${REGISTER_URL}`, ""] : []),
    `Your data: ${data}`,
    why,
    "",
    `Privacy Policy: ${SITE_URL}/policies/privacy`,
    `Terms: ${SITE_URL}/legal/terms`,
    REPLY_TO,
  ].join("\n");

  return { subject, html, text };
}

/** Null when there is nothing to draw, or drawing failed: the message still goes. */
async function previewAttachment(input: CertificateEmailInput) {
  if (input.design !== "hackday-2026" || !input.issueDate) return null;
  try {
    const png = await renderEmailPreview({
      fullName: input.name?.trim() ?? "",
      teamName: input.teamName,
      award: input.award,
      certificateNumber: input.certificateNumber?.trim() ?? "",
      issueDate: input.issueDate,
      verifyUrl: `${SITE_URL}/verify/${input.certificateNumber?.trim() || input.certificateId}`,
    });
    return { filename: "certificate-preview.png", content: png.toString("base64"), content_id: PREVIEW_ID };
  } catch (err) {
    logger.warn("[certificate] preview failed", {
      certificateId: input.certificateId ?? null,
      error: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}

export async function sendCertificateEmail(
  input: CertificateEmailInput,
): Promise<CertificateEmailResult> {
  if (!input.to || !input.to.includes("@")) {
    return { ok: false, error: "recipient has no usable email address" };
  }

  const preview = await previewAttachment(input);
  const { subject, html, text } = buildCertificateEmail(input, preview !== null);

  const res = await sendResendEmail(
    { from: FROM, to: [input.to], subject, html, text, reply_to: REPLY_TO, ...(preview ? { attachments: [preview] } : {}) },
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
