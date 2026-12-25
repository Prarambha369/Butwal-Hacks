import { describe, expect, it, vi } from "vitest";
import {
  handleReport,
  parseReport,
  scrub,
  scrubUrl,
  type ReportEnv,
} from "../../../../supabase/functions/report/handler";
import { sendEmail } from "../../../../supabase/functions/_shared/resend";

const ORIGIN = "https://www.butwalhacks.com";
const HOOK = "https://hooks.slack.com/services/T/B/X";
const valid = {
  kind: "report",
  message: "The register button does nothing.",
  page: `${ORIGIN}/events/hackday`,
  browser: "x",
  userAgent: "Firefox",
  screen: "390x844",
};
const env: ReportEnv = { SLACK_WEBHOOK_URL: HOOK };

function req(body: unknown, origin: string | null = ORIGIN) {
  return new Request("https://proj.supabase.co/functions/v1/report", {
    method: "POST",
    headers: origin ? { origin } : {},
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

const answering = (...statuses: number[]) => {
  const fn = vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) => new Response("{}", { status: 200 }));
  for (const status of statuses) fn.mockResolvedValueOnce(new Response("{}", { status }));
  return fn;
};
const run = (body: unknown, e: ReportEnv = env, fetch = answering()) =>
  handleReport(req(body), { env: e, fetch, retryDelayMs: 0 });
const sentText = (fetch: ReturnType<typeof answering>) =>
  String(JSON.parse(String(fetch.mock.calls.at(-1)?.[1]?.body)).text);

describe("scrubbing", () => {
  it("keeps only origin and path, without tokens or addresses", () => {
    expect(scrubUrl(`${ORIGIN}/events/hackday?token=abc#x`)).toBe(`${ORIGIN}/events/hackday`);
    expect(scrubUrl(`${ORIGIN}/claim/abc123`)).toBe(`${ORIGIN}/claim/[redacted]`);
    expect(scrubUrl(`${ORIGIN}/u/a%40b.com`)).toBe(`${ORIGIN}/u/[email]`);
    expect(scrubUrl("javascript:alert(1)")).toBe("");
  });

  it("removes secrets from free text", () => {
    const out = scrub(
      `mail sita@example.com at ${ORIGIN}/p?code=1 Bearer abc.def token=hunter2 ${["eyJa", "eyJb", "sig"].join(".")} /claim/zzz 9f8a7b6c5d4e3f2a1b0c9d8e`,
    );
    for (const secret of ["sita@", "code=1", "abc.def", "hunter2", "eyJa", "zzz", "9f8a7b6c"]) {
      expect(out).not.toContain(secret);
    }
  });

  it("ignores any identity the browser sends", () => {
    const parsed = parseReport({ ...valid, user_id: "auth0|someone" });
    expect(JSON.stringify(parsed)).not.toContain("someone");
  });
});

describe("handleReport", () => {
  it("says ok only after Slack accepts, with mentions defused", async () => {
    const fetch = answering();
    const res = await run({ ...valid, message: "<!channel> @everyone broken" }, env, fetch);
    expect(res.status).toBe(200);
    expect(String(fetch.mock.calls[0][0])).toBe(HOOK);
    expect(sentText(fetch)).not.toContain("<!channel>");
    expect(sentText(fetch)).not.toContain("@everyone");
  });

  it("falls back to the channel address when the webhook fails", async () => {
    const fetch = answering(500);
    const res = await run(valid, { ...env, SLACK_EMAIL_CHANNEL: "c@t.slack.com", RESEND_API_KEY: "re_x" }, fetch);
    expect(res.status).toBe(200);
    expect(String(fetch.mock.calls[1][0])).toContain("api.resend.com");
  });

  it("answers 502 when delivery fails and 503 when nothing is set", async () => {
    expect((await run(valid, env, answering(500))).status).toBe(502);
    expect((await run(valid, {})).status).toBe(503);
  });

  it("drops the honeypot without sending, and refuses bad input and origins", async () => {
    const fetch = answering();
    expect((await run({ ...valid, website: "spam" }, env, fetch)).status).toBe(200);
    expect((await run({ ...valid, message: "a" }, env, fetch)).status).toBe(400);
    expect((await run({ ...valid, email: "nope" }, env, fetch)).status).toBe(400);
    expect((await run("x".repeat(20_000), env, fetch)).status).toBe(413);
    expect((await handleReport(req(valid, "https://evil.example"), { env, fetch })).status).toBe(403);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("limits reports and posts a repeated crash once", async () => {
    const limited = { ...env, SUPABASE_URL: "https://proj.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "k" };
    const over = vi.fn(async () => new Response("false"));
    expect((await run(valid, limited, over)).status).toBe(429);

    const seen = new Set<string>();
    let slack = 0;
    const counting = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      if (String(url) === HOOK) return (slack++, new Response("ok"));
      const { p_key, p_max } = JSON.parse(String(init?.body)) as { p_key: string; p_max: number };
      const repeat = seen.has(p_key);
      seen.add(p_key);
      return new Response(String(!(p_max === 1 && repeat)));
    });
    for (const n of [1, 2]) await run({ ...valid, kind: "crash", message: `TypeError at row ${n}` }, limited, counting);
    expect(slack).toBe(1);
  });
});

describe("sendEmail", () => {
  const email = { from: "a@mail.butwalhacks.com", to: ["b@example.com"], subject: "s", text: "t" };
  const send = (fetch: ReturnType<typeof answering>) => sendEmail(email, { apiKey: "re_x", fetch, retryDelayMs: 0 });
  const keys = (fetch: ReturnType<typeof answering>) =>
    fetch.mock.calls.map(([, init]) => (init?.headers as Record<string, string>)["Idempotency-Key"]);

  it("retries a temporary failure once, with the same key", async () => {
    const fetch = answering(503);
    expect((await send(fetch)).ok).toBe(true);
    expect(keys(fetch)).toHaveLength(2);
    expect(keys(fetch)[0]).toBe(keys(fetch)[1]);
  });

  it("does not retry a rejection, and gives up after two tries", async () => {
    const rejected = answering(403);
    expect(await send(rejected)).toEqual({ ok: false, status: 403 });
    expect(rejected).toHaveBeenCalledTimes(1);
    const down = answering(500, 500, 500);
    expect((await send(down)).ok).toBe(false);
    expect(down).toHaveBeenCalledTimes(2);
  });
});
