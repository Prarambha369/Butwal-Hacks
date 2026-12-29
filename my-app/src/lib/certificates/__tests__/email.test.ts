import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Certificate delivery email.
 *
 * The failure path is the interesting one. A send failure is the single most
 * likely place for a recipient address to leak, because that is the branch a
 * developer reaches for first when debugging "why did the bulk send not go
 * out", and bulk means many failures at once.
 */

const mockLogger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
const sendResendEmail = vi.fn();

vi.mock("@/lib/resend", () => ({ sendResendEmail }));
vi.mock("@/lib/logger", () => ({ logger: mockLogger }));
vi.mock("@/lib/constants", () => ({
  SITE_URL: "https://butwalhacks.com",
  APP_URL: "https://app.butwalhacks.com",
}));

const RECIPIENT = "recipient.person@butwalhacks.com";

async function load() {
  return import("@/lib/certificates/email");
}

beforeEach(() => {
  vi.clearAllMocks();
  sendResendEmail.mockResolvedValue({ ok: true, status: 200 });
});

describe("sendCertificateEmail", () => {
  it("sends the verification link rather than attaching a PDF", async () => {
    const { sendCertificateEmail } = await load();

    await sendCertificateEmail({
      to: RECIPIENT,
      name: "Asha Sharma",
      verifyUrl: "https://butwalhacks.com/verify/cert-1",
      eventId: "evt-1",
      certificateId: "cert-1",
    });

    expect(sendResendEmail).toHaveBeenCalledOnce();
    const call = sendResendEmail.mock.calls[0][0] as Record<string, unknown>;
    // An emailed PDF is forwardable, editable and re-uploadable; a link stays
    // checkable and reflects revocation.
    expect(call.attachments).toBeUndefined();
    expect(JSON.stringify(call)).toContain("/verify/cert-1");
  });

  it("never writes the recipient address to the logs on failure", async () => {
    sendResendEmail.mockResolvedValue({ ok: false, status: 429 });
    const { sendCertificateEmail } = await load();

    const result = await sendCertificateEmail({
      to: RECIPIENT,
      name: "Asha Sharma",
      verifyUrl: "https://butwalhacks.com/verify/cert-1",
      eventId: "evt-1",
      certificateId: "cert-1",
    });

    expect(result.ok).toBe(false);
    expect(mockLogger.warn).toHaveBeenCalled();

    // CWE-532. Application logs are a different access and retention domain
    // from the delivery system, so an address written there is copied out of
    // the boundary that was supposed to contain it. A bulk run with a failing
    // provider wrote every recipient. The certificate id identifies the row
    // without carrying the person.
    const logged = JSON.stringify(mockLogger.warn.mock.calls);
    expect(logged).not.toContain(RECIPIENT);
    expect(logged).not.toContain("butwalhacks.com");
    // The row is still identifiable, so the failure is actionable.
    expect(logged).toContain("cert-1");
    expect(logged).toContain("429");
  });

  it("escapes recipient-supplied text in the HTML body", async () => {
    const { sendCertificateEmail } = await load();

    await sendCertificateEmail({
      to: RECIPIENT,
      name: '<img src=x onerror="alert(1)">',
      verifyUrl: "https://butwalhacks.com/verify/cert-1",
      eventId: "evt-1",
      certificateId: "cert-1",
    });

    const call = sendResendEmail.mock.calls[0][0] as { html?: string };
    // The name is roster-supplied, so it is attacker-influenced data rendered
    // into an email body.
    expect(call.html ?? "").not.toContain("<img src=x");
    expect(call.html ?? "").toContain("&lt;img");
  });

  it("tells an unclaimed profile owner how to claim, in HTML and text", async () => {
    const { sendCertificateEmail } = await load();
    const to = "claim.me@example.com";

    await sendCertificateEmail({
      to,
      name: "Test Person",
      verifyUrl: "https://butwalhacks.com/verify/cert-1",
      eventId: "evt-1",
      certificateId: "cert-1",
      isClaimed: false,
    });

    const call = sendResendEmail.mock.calls[0][0] as { html?: string; text?: string };
    const html = call.html ?? "";
    const text = call.text ?? "";

    for (const body of [html, text]) {
      expect(body).toContain("Your Butwal Hacks account is ready with your team and project.");
      expect(body).toContain(to);
      expect(body).toContain("Sign in to claim your certificate");
    }

    const signInLine = text
      .split("\n")
      .find((line) => line.startsWith("https://app.butwalhacks.com/auth/login"));
    expect(signInLine).toBeDefined();
    const signIn = new URL(signInLine as string);
    expect(signIn.searchParams.get("login_hint")).toBe(to);
    expect(signIn.searchParams.get("returnTo")).toBe("/dashboard/hacker/certificates");
  });

  it("omits the claim section for a claimed profile", async () => {
    const { sendCertificateEmail } = await load();

    await sendCertificateEmail({
      to: "claimed@example.com",
      name: "Test Person",
      verifyUrl: "https://butwalhacks.com/verify/cert-1",
      eventId: "evt-1",
      certificateId: "cert-1",
      isClaimed: true,
    });

    const call = sendResendEmail.mock.calls[0][0] as { html?: string; text?: string };
    for (const body of [call.html ?? "", call.text ?? ""]) {
      expect(body).not.toContain("Your Butwal Hacks account is ready");
      expect(body).not.toContain("Sign in to claim your certificate");
      expect(body).not.toContain("login_hint");
    }
  });

  it("shows the certificate name and how to correct it, and sets Reply-To", async () => {
    const { sendCertificateEmail } = await load();

    await sendCertificateEmail({
      to: "named@example.com",
      name: "Test Person",
      verifyUrl: "https://butwalhacks.com/verify/cert-1",
      eventId: "evt-1",
      certificateId: "cert-1",
      isClaimed: true,
    });

    const call = sendResendEmail.mock.calls[0][0] as {
      html?: string;
      text?: string;
      reply_to?: string;
    };
    expect(call.reply_to).toBe("contact@butwalhacks.com");
    expect(call.html ?? "").toContain("Certificate name: <strong>Test Person</strong>");
    expect(call.text ?? "").toContain(
      "Certificate name: Test Person. If this name is wrong, reply to this email with the correct one.",
    );
    expect(call.html ?? "").toContain("If this name is wrong");
  });

  it("includes the certificate number when provided", async () => {
    const { sendCertificateEmail } = await load();

    await sendCertificateEmail({
      to: "numbered@example.com",
      name: "Test Person",
      verifyUrl: "https://butwalhacks.com/verify/BH-HD26-7K4QXM",
      eventId: "evt-1",
      certificateId: "cert-1",
      certificateNumber: "BH-HD26-7K4QXM",
      isClaimed: true,
    });

    const call = sendResendEmail.mock.calls[0][0] as { html?: string; text?: string };
    expect(call.html ?? "").toContain("BH-HD26-7K4QXM");
    expect(call.text ?? "").toContain("Certificate ID: BH-HD26-7K4QXM");
    expect(call.html ?? "").not.toContain("Add to LinkedIn");
  });

  it("includes an Add to LinkedIn link when provided", async () => {
    const { sendCertificateEmail } = await load();
    const linkedInUrl =
      "https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&name=HackDay+Butwal%3A+1st+Prize";

    await sendCertificateEmail({
      to: "linkedin@example.com",
      name: "Test Person",
      verifyUrl: "https://butwalhacks.com/verify/BH-HD26-7K4QXM",
      eventId: "evt-1",
      certificateId: "cert-1",
      certificateNumber: "BH-HD26-7K4QXM",
      linkedInUrl,
      isClaimed: true,
    });

    const call = sendResendEmail.mock.calls[0][0] as { html?: string; text?: string };
    expect(call.html ?? "").toContain("Add to LinkedIn");
    expect(call.html ?? "").toContain('rel="noopener noreferrer"');
    expect(call.html ?? "").toContain("startTask=CERTIFICATION_NAME");
    expect(call.text ?? "").toContain(`Add to LinkedIn: ${linkedInUrl}`);
  });

  it("greets a winner with the award and event title in HTML and text, escaping HTML", async () => {
    const { sendCertificateEmail } = await load();

    await sendCertificateEmail({
      to: "winner@example.com",
      name: "Test Winner",
      verifyUrl: "https://butwalhacks.com/verify/BH-HD26-M2XTR8",
      eventId: "evt-1",
      eventTitle: "HackDay <Butwal>",
      certificateId: "cert-1",
      award: "1st Prize & Best Demo",
      isClaimed: true,
    });

    const call = sendResendEmail.mock.calls[0][0] as { html?: string; text?: string };
    expect(call.html ?? "").toContain(
      "You won 1st Prize &amp; Best Demo at HackDay &lt;Butwal&gt;. Your certificate is ready. Anyone can confirm it is genuine",
    );
    expect(call.html ?? "").not.toContain("certificate of participation");
    expect(call.html ?? "").not.toContain("<Butwal>");
    expect(call.text ?? "").toContain(
      "You won 1st Prize & Best Demo at HackDay <Butwal>. Your certificate is ready. Anyone can confirm it is genuine",
    );
    expect(call.text ?? "").not.toContain("certificate of participation");
  });

  it("falls back to neutral wording when an award has no event title", async () => {
    const { sendCertificateEmail } = await load();

    await sendCertificateEmail({
      to: "winner@example.com",
      name: "Test Winner",
      verifyUrl: "https://butwalhacks.com/verify/BH-HD26-M2XTR8",
      eventId: "evt-1",
      certificateId: "cert-1",
      award: "1st Prize",
      isClaimed: true,
    });

    const call = sendResendEmail.mock.calls[0][0] as { html?: string; text?: string };
    for (const body of [call.html ?? "", call.text ?? ""]) {
      expect(body).toContain("Your certificate is ready. Anyone can confirm it is genuine");
      expect(body).not.toContain("certificate of participation");
      expect(body).not.toContain("You won");
    }
  });

  it("keeps participation wording when there is no award", async () => {
    const { sendCertificateEmail } = await load();

    await sendCertificateEmail({
      to: "participant@example.com",
      name: "Test Participant",
      verifyUrl: "https://butwalhacks.com/verify/BH-HD26-7K4QXM",
      eventId: "evt-1",
      eventTitle: "HackDay Butwal",
      certificateId: "cert-1",
      award: null,
      isClaimed: true,
    });

    const call = sendResendEmail.mock.calls[0][0] as { html?: string; text?: string };
    for (const body of [call.html ?? "", call.text ?? ""]) {
      expect(body).toContain("Your certificate of participation is ready. Anyone can confirm it is genuine");
      expect(body).not.toContain("You won");
    }
  });
});
