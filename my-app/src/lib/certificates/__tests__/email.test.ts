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


async function load() {
  return import("@/lib/certificates/email");
}

beforeEach(() => {
  vi.clearAllMocks();
  sendResendEmail.mockResolvedValue({ ok: true, status: 200 });
});

type Sent = { subject: string; html: string; text: string; reply_to?: string; attachments?: { content: string; content_id?: string }[] };

const winner = {
  to: "asha.thapa@gmail.com",
  name: "Asha Thapa",
  eventId: "evt-1",
  eventTitle: "HackDay Butwal",
  certificateId: "cert-1",
  certificateNumber: "BH-HD26-7K4QXM",
  award: "1st Prize",
  teamName: "Devi",
  design: "hackday-2026",
  issueDate: "2026-12-26T06:00:00Z",
  isClaimed: false,
};

async function send(over: Record<string, unknown> = {}): Promise<Sent> {
  const { sendCertificateEmail } = await load();
  await sendCertificateEmail({ ...winner, ...over });
  return sendResendEmail.mock.calls.at(-1)![0] as Sent;
}

const links = (body: string) => body.match(/https:\/\/app\.butwalhacks\.com[^"\s]*/g) ?? [];

describe("sendCertificateEmail", () => {
  it("leads an unclaimed Gmail owner to Google, with no verify link, ID, PDF or LinkedIn", async () => {
    const mail = await send();
    for (const body of [mail.html, mail.text]) {
      expect(body).toContain("Claim my certificate");
      expect(body).toContain("Use a password instead");
      expect(body).toContain("We hope you claimed all of it in time.");
      expect(body).not.toMatch(/\/verify\/|BH-HD26|\.pdf|\/pdf|linkedin\.com/i);
    }
    const [google, password] = links(mail.text).map((link) => new URL(link));
    expect(google.searchParams.get("connection")).toBe("google-oauth2");
    expect(google.searchParams.get("login_hint")).toBe(winner.to);
    expect(google.searchParams.get("returnTo")).toBe("/dashboard/hacker/certificates");
    expect(password.searchParams.get("screen_hint")).toBe("signup");
    expect(mail.subject).toBe("Your HackDay Butwal certificate is here (sorry it is late)");
    expect(mail.text).toContain("You won 1st Prize at HackDay Butwal with Team Devi.");
    expect(mail.text).toContain("Rs. 11,111 in cash");
    expect(mail.text).toContain("is public. You can make it private");
    expect(mail.reply_to).toBe("contact@butwalhacks.com");
  });

  it("carries the preview inside the message, never at a URL", async () => {
    const mail = await send();
    expect(mail.html).toContain('src="cid:certificate-preview"');
    const png = Buffer.from(mail.attachments![0].content, "base64");
    expect(mail.attachments![0].content_id).toBe("certificate-preview");
    expect(png.subarray(1, 4).toString()).toBe("PNG");
    expect(png.length).toBeLessThan(150_000);
  });

  it("sends without the picture when it cannot be drawn", async () => {
    const mail = await send({ issueDate: "" });
    expect(mail.attachments).toBeUndefined();
    expect(mail.html).not.toContain("cid:");
    expect(mail.html).toContain("Claim my certificate");
  });

  it("asks any other address to sign up and verify", async () => {
    const mail = await send({ to: "claim.me@example.com" });
    expect(mail.text).toContain("Sign up with claim.me@example.com and a password");
    expect(mail.text).not.toContain("Use a password instead");
    expect(new URL(links(mail.text)[0]!).searchParams.get("screen_hint")).toBe("signup");
  });

  it("gives a claimed profile one button to the Certificates page", async () => {
    const mail = await send({ isClaimed: true });
    expect(links(mail.text)).toEqual(["https://app.butwalhacks.com/dashboard/hacker/certificates"]);
    expect(mail.html).not.toContain("Claim my certificate");
  });

  it("never calls a participant a winner, and lists only what every team got", async () => {
    const mail = await send({ award: null });
    expect(mail.text).toContain("You built with Devi at HackDay Butwal");
    expect(mail.text).toContain("What every team got");
    expect(mail.text).not.toMatch(/You won|What your team won/);
  });

  it("lists only the every-team items for an award it does not know", async () => {
    const mail = await send({ award: "Crowd Favourite" });
    expect(mail.text).toContain("What every team got");
    expect(mail.text).not.toContain("What your team won");
  });

  it("treats an award named like an object property as one it does not know", async () => {
    const mail = await send({ award: "constructor" });
    expect(mail.text).toContain("You won constructor");
  });

  it("leaves HackDay's prizes, sponsors and data line off other events", async () => {
    const mail = await send({ design: null, eventTitle: "Build In Public", award: null });
    expect(mail.subject).toBe("Your Build In Public certificate is here");
    expect(mail.html).not.toMatch(/ElevenLabs|made possible|HackDay Butwal|Sorry, this is late/);
    expect(mail.attachments).toBeUndefined();
  });

  it("stops inviting to Cyberutsav from 15 January 2027 in Nepal", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-01-14T23:59:00+05:45"));
    expect((await send({ design: null })).text).toContain("utm_content=hackday_certificate");
    vi.setSystemTime(new Date("2027-01-15T00:00:00+05:45"));
    expect((await send({ design: null })).text).not.toContain("Cyberutsav");
    vi.useRealTimers();
  });

  it("wishes a happy new year only before 1 January 2027 in Nepal", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-31T23:59:00+05:45"));
    const before = await send();
    expect(before.html).toContain("<b>Happy New Year in advance</b> from all of us");
    expect(before.text).toContain("Happy New Year in advance from all of us at Butwal Hacks.");
    vi.setSystemTime(new Date("2027-01-01T00:00:00+05:45"));
    const after = await send();
    expect(after.html + after.text).not.toContain("Happy New Year");
    vi.useRealTimers();
  });

  it("escapes every personal value in the HTML", async () => {
    const mail = await send({
      name: '<img src=x onerror="alert(1)">',
      teamName: "<b>team</b>",
      to: '"><script>@example.com',
      award: null,
    });
    expect(mail.html).not.toContain("<img src=x");
    expect(mail.html).not.toContain("<b>team</b>");
    expect(mail.html).not.toContain("<script>");
  });

  it("never writes the recipient address to the logs on failure", async () => {
    sendResendEmail.mockResolvedValue({ ok: false, status: 429 });
    const { sendCertificateEmail } = await load();

    const result = await sendCertificateEmail(winner);

    expect(result.ok).toBe(false);
    const logged = JSON.stringify(mockLogger.warn.mock.calls);
    expect(logged).not.toContain(winner.to);
    expect(logged).toContain("cert-1");
    expect(logged).toContain("429");
  });
});
