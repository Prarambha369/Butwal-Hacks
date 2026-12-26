import { describe, expect, it, vi } from "vitest";
import {
  buildEmail,
  buildSlackPayload,
  escapeHtml,
  escapeSlack,
  handleContact,
  validateContact,
  type ContactEnv,
  type ContactMessage,
} from "../../../../supabase/functions/contact/handler";

const ORIGIN = "https://www.butwalhacks.com";
const valid = {
  topic: "sponsor",
  name: "Sita Sharma",
  email: "Sita@Example.com",
  subject: "Sponsoring the next event",
  message: "Hello, we would like to sponsor the next hackathon.",
  website: "",
};

const baseEnv: ContactEnv = {
  RESEND_API_KEY: "re_test",
  SLACK_WEBHOOK_URL: "https://hooks.slack.com/services/T/B/X",
  SUPABASE_URL: "https://proj.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: "service-key",
};

function req(body: unknown, init: { origin?: string | null; method?: string; ip?: string } = {}) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  const origin = init.origin === undefined ? ORIGIN : init.origin;
  if (origin) headers.origin = origin;
  if (init.ip) headers["x-forwarded-for"] = `${init.ip}, 10.0.0.1`;
  return new Request("https://proj.supabase.co/functions/v1/contact", {
    method: init.method ?? "POST",
    headers,
    body: init.method === "OPTIONS" || init.method === "GET" ? undefined : JSON.stringify(body),
  });
}

type Route = { resend?: Response | Error; slack?: Response | Error; rpc?: Response | Error };

function mockFetch(route: Route = {}) {
  return vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
    const url = String(input);
    const pick = url.includes("api.resend.com")
      ? route.resend ?? new Response('{"id":"e1"}', { status: 200 })
      : url.includes("hooks.slack.com")
        ? route.slack ?? new Response("ok", { status: 200 })
        : url.includes("/rpc/contact_rate_limit_hit")
          ? route.rpc ?? new Response("true", { status: 200 })
          : new Response("not found", { status: 404 });
    if (pick instanceof Error) throw pick;
    return pick;
  });
}

function callsTo(fetchMock: ReturnType<typeof mockFetch>, host: string) {
  return fetchMock.mock.calls.filter(([u]) => String(u).includes(host));
}

describe("validateContact", () => {
  it("accepts a valid message and normalizes it", () => {
    const r = validateContact({ ...valid, name: "  Sita\r\nSharma ", subject: "Hi\nthere" });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.name).toBe("Sita Sharma");
      expect(r.data.subject).toBe("Hi there");
      expect(r.data.email).toBe("sita@example.com");
      expect(r.data.topic).toBe("sponsor");
    }
  });

  it("falls back to the general topic for unknown topics", () => {
    const r = validateContact({ ...valid, topic: "<script>" });
    expect(r.ok && r.data.topic).toBe("general");
  });

  it.each([
    ["short name", { name: "A" }],
    ["long name", { name: "a".repeat(101) }],
    ["bad email", { email: "not-an-email" }],
    ["email with angle brackets", { email: "a<b>@x.com" }],
    ["short subject", { subject: "Hi" }],
    ["short message", { message: "too short" }],
    ["long message", { message: "a".repeat(5001) }],
    ["non-string field", { message: 12345678901 }],
  ])("rejects %s", (_label, patch) => {
    const r = validateContact({ ...valid, ...patch });
    expect(r.ok).toBe(false);
    expect(r.ok === false && !r.spam && r.error).toBeTruthy();
  });

  it("rejects non-object bodies", () => {
    expect(validateContact(null).ok).toBe(false);
    expect(validateContact([valid]).ok).toBe(false);
    expect(validateContact("hi").ok).toBe(false);
  });

  it("flags a filled honeypot as spam", () => {
    expect(validateContact({ ...valid, website: "http://spam.example" })).toEqual({ ok: false, spam: true });
  });

  it("strips control and bidi characters", () => {
    const r = validateContact({ ...valid, name: "Sita\u0000‮ Sharma" });
    expect(r.ok && r.data.name).toBe("Sita Sharma");
  });
});

describe("escaping", () => {
  it("escapes HTML", () => {
    expect(escapeHtml(`<img src=x onerror="a('b')">&`)).toBe(
      "&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;",
    );
  });

  it("neutralizes Slack mentions, links and @channel", () => {
    const out = escapeSlack("<!channel> <@U123> <https://evil|click> @here @Everyone & co");
    expect(out).not.toMatch(/[<>]/);
    expect(out).toContain("&lt;!channel&gt;");
    expect(out).toContain("@​here");
    expect(out).toContain("@​Everyone");
    expect(out).toContain("&amp; co");
  });
});

const msg: ContactMessage = {
  topic: "press",
  name: "<b>Ram</b>",
  email: "ram@example.com",
  subject: "Interview <!channel>",
  message: "x".repeat(400),
};

describe("buildEmail", () => {
  it("escapes user content in HTML, sets reply_to, and includes plain text", () => {
    const e = buildEmail(msg, { from: "Contact <contact@mail.butwalhacks.com>", to: ["contact@butwalhacks.com"], receivedAt: "2026-11-30T00:00:00.000Z" });
    expect(e.reply_to).toBe("ram@example.com");
    expect(e.to).toEqual(["contact@butwalhacks.com"]);
    expect(e.html).not.toContain("<b>Ram</b>");
    expect(e.html).toContain("&lt;b&gt;Ram&lt;/b&gt;");
    expect(e.text).toContain("<b>Ram</b>");
    expect(e.subject).toBe("[Contact · Press] Interview <!channel>");
  });
});

describe("buildSlackPayload", () => {
  it("truncates the message to 300 characters and escapes everything", () => {
    const p = buildSlackPayload(msg, "2026-11-30T00:00:00.000Z");
    expect(p.text).toContain("x".repeat(300) + "…");
    expect(p.text).not.toContain("x".repeat(301));
    expect(p.text).not.toMatch(/<!channel>|<b>/);
    expect(p.text).toContain("ram@example.com");
    expect(p.text).toContain("2026-11-30T00:00:00.000Z");
    expect(p.unfurl_links).toBe(false);
  });
});

describe("handleContact", () => {
  it("answers CORS preflight for the allowed origin only", async () => {
    const ok = await handleContact(req(null, { method: "OPTIONS" }), { env: baseEnv, fetch: mockFetch() });
    expect(ok.status).toBe(204);
    expect(ok.headers.get("access-control-allow-origin")).toBe(ORIGIN);

    const bad = await handleContact(req(null, { method: "OPTIONS", origin: "https://evil.example" }), { env: baseEnv, fetch: mockFetch() });
    expect(bad.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("allows extra origins from CONTACT_ALLOWED_ORIGINS", async () => {
    const f = mockFetch();
    const res = await handleContact(req(valid, { origin: "http://localhost:3000" }), {
      env: { ...baseEnv, CONTACT_ALLOWED_ORIGINS: "http://localhost:3000/" },
      fetch: f,
    });
    expect(res.status).toBe(200);
  });

  it("rejects other origins and missing Origin without sending", async () => {
    const f = mockFetch();
    expect((await handleContact(req(valid, { origin: "https://evil.example" }), { env: baseEnv, fetch: f })).status).toBe(403);
    expect((await handleContact(req(valid, { origin: null }), { env: baseEnv, fetch: f })).status).toBe(403);
    expect(f).not.toHaveBeenCalled();
  });

  it("rejects non-POST methods", async () => {
    const res = await handleContact(req(null, { method: "GET" }), { env: baseEnv, fetch: mockFetch() });
    expect(res.status).toBe(405);
  });

  it("sends email to CONTACT_TO with reply-to and posts to Slack", async () => {
    const f = mockFetch();
    const res = await handleContact(req(valid, { ip: "203.0.113.7" }), {
      env: baseEnv,
      fetch: f,
      now: () => new Date("2026-11-30T05:00:00Z"),
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(res.headers.get("access-control-allow-origin")).toBe(ORIGIN);

    const [resendCall] = callsTo(f, "api.resend.com");
    const sent = JSON.parse(String(resendCall[1]?.body));
    expect(sent.to).toEqual(["contact@butwalhacks.com"]);
    expect(sent.from).toContain("@mail.butwalhacks.com");
    expect(sent.reply_to).toBe("sita@example.com");
    expect((resendCall[1]?.headers as Record<string, string>).Authorization).toBe("Bearer re_test");

    expect(callsTo(f, "hooks.slack.com")).toHaveLength(1);

    const [rpcCall] = callsTo(f, "/rpc/contact_rate_limit_hit");
    const rpcBody = JSON.parse(String(rpcCall[1]?.body));
    expect(rpcBody.p_key).toMatch(/^[0-9a-f]{64}$/);
    expect(String(rpcCall[1]?.body)).not.toContain("203.0.113.7");
  });

  it("uses CONTACT_TO and CONTACT_FROM when set", async () => {
    const f = mockFetch();
    await handleContact(req(valid), { env: { ...baseEnv, CONTACT_TO: "a@butwalhacks.com, b@butwalhacks.com", CONTACT_FROM: "X <x@mail.butwalhacks.com>" }, fetch: f });
    const sent = JSON.parse(String(callsTo(f, "api.resend.com")[0][1]?.body));
    expect(sent.to).toEqual(["a@butwalhacks.com", "b@butwalhacks.com"]);
    expect(sent.from).toBe("X <x@mail.butwalhacks.com>");
  });

  it("falls back to CONTACT_EMAIL when CONTACT_TO is unset", async () => {
    const f = mockFetch();
    await handleContact(req(valid), { env: { ...baseEnv, CONTACT_EMAIL: "old@butwalhacks.com" }, fetch: f });
    expect(JSON.parse(String(callsTo(f, "api.resend.com")[0][1]?.body)).to).toEqual(["old@butwalhacks.com"]);
  });

  it("sends a separate plain-text copy to SLACK_EMAIL_CHANNEL", async () => {
    const f = mockFetch();
    const res = await handleContact(req({ ...valid, subject: "Ping @channel please" }), {
      env: { ...baseEnv, SLACK_WEBHOOK_URL: undefined, SLACK_EMAIL_CHANNEL: "abc@team.slack.com" },
      fetch: f,
    });
    expect(res.status).toBe(200);
    const sends = callsTo(f, "api.resend.com").map(([, init]) => JSON.parse(String(init?.body)));
    expect(sends).toHaveLength(2);
    expect(sends[0].to).toEqual(["contact@butwalhacks.com"]);
    const slackCopy = sends[1];
    expect(slackCopy.to).toEqual(["abc@team.slack.com"]);
    expect(slackCopy.html).toBeUndefined();
    expect(slackCopy.text).toContain("sita@example.com");
    expect(slackCopy.text).toContain("@\u200Bchannel");
    expect(callsTo(f, "hooks.slack.com")).toHaveLength(0);
  });

  it("still succeeds when the Slack channel email fails", async () => {
    let n = 0;
    const f = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/rpc/")) return new Response("true");
      if (url.includes("api.resend.com")) {
        n += 1;
        const body = JSON.parse(String(init?.body));
        if (body.to[0] === "abc@team.slack.com") throw new Error("bounce");
        return new Response('{"id":"x"}');
      }
      return new Response("ok");
    });
    const res = await handleContact(req(valid), {
      env: { ...baseEnv, SLACK_EMAIL_CHANNEL: "abc@team.slack.com" },
      fetch: f as unknown as typeof fetch,
    });
    expect(res.status).toBe(200);
    expect(n).toBe(3); // the team email, then the channel copy and its one retry
  });

  it("fails when the team email fails even if the Slack channel email works", async () => {
    const f = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/rpc/")) return new Response("true");
      const body = JSON.parse(String(init?.body ?? "{}"));
      if (url.includes("api.resend.com") && body.to?.[0] === "contact@butwalhacks.com") return new Response("{}", { status: 500 });
      return new Response("{}");
    });
    const res = await handleContact(req(valid), {
      env: { ...baseEnv, SLACK_EMAIL_CHANNEL: "abc@team.slack.com" },
      fetch: f as unknown as typeof fetch,
    });
    expect(res.status).toBe(502);
  });

  it("still succeeds when Slack fails", async () => {
    const f = mockFetch({ slack: new Error("network down") });
    const res = await handleContact(req(valid), { env: baseEnv, fetch: f });
    expect(res.status).toBe(200);
  });

  it("succeeds without Slack configured", async () => {
    const f = mockFetch();
    const res = await handleContact(req(valid), { env: { ...baseEnv, SLACK_WEBHOOK_URL: undefined }, fetch: f });
    expect(res.status).toBe(200);
    expect(callsTo(f, "hooks.slack.com")).toHaveLength(0);
  });

  it("reports failure when Resend fails, even if Slack worked", async () => {
    const f = mockFetch({ resend: new Response('{"message":"bad"}', { status: 422 }) });
    const res = await handleContact(req(valid), { env: baseEnv, fetch: f });
    expect(res.status).toBe(502);
    expect((await res.json()).error).toBeTruthy();
    expect(callsTo(f, "hooks.slack.com")).toHaveLength(1);
  });

  it("never pretends success when RESEND_API_KEY is missing", async () => {
    const f = mockFetch();
    const res = await handleContact(req(valid), { env: { ...baseEnv, RESEND_API_KEY: undefined }, fetch: f });
    expect(res.status).toBe(503);
    expect(callsTo(f, "api.resend.com")).toHaveLength(0);
  });

  it("returns 400 with a message for invalid input", async () => {
    const f = mockFetch();
    const res = await handleContact(req({ ...valid, email: "nope" }), { env: baseEnv, fetch: f });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/email/i);
    expect(callsTo(f, "api.resend.com")).toHaveLength(0);
  });

  it("returns 400 for malformed JSON", async () => {
    const r = new Request("https://x/functions/v1/contact", { method: "POST", headers: { origin: ORIGIN }, body: "{nope" });
    expect((await handleContact(r, { env: baseEnv, fetch: mockFetch() })).status).toBe(400);
  });

  it("returns 413 for oversized bodies", async () => {
    const res = await handleContact(req({ ...valid, message: "a".repeat(20_000) }), { env: baseEnv, fetch: mockFetch() });
    expect(res.status).toBe(413);
  });

  it("counts the body limit in bytes, not characters", async () => {
    // 6,000 Devanagari characters are ~18 KB of UTF-8, over the 16 KB limit.
    const r = new Request("https://x/functions/v1/contact", {
      method: "POST",
      headers: { origin: ORIGIN },
      body: JSON.stringify({ ...valid, extra: "क".repeat(6000) }),
    });
    expect((await handleContact(r, { env: baseEnv, fetch: mockFetch() })).status).toBe(413);
  });

  it("silently drops honeypot submissions", async () => {
    const f = mockFetch();
    const res = await handleContact(req({ ...valid, website: "spam" }), { env: baseEnv, fetch: f });
    expect(res.status).toBe(200);
    expect(f).not.toHaveBeenCalled();
  });

  it("returns 429 when the rate limit says no", async () => {
    const f = mockFetch({ rpc: new Response("false", { status: 200 }) });
    const res = await handleContact(req(valid), { env: baseEnv, fetch: f });
    expect(res.status).toBe(429);
    expect(callsTo(f, "api.resend.com")).toHaveLength(0);
  });

  it("fails open when the rate limit RPC errors", async () => {
    const f = mockFetch({ rpc: new Error("db down") });
    const res = await handleContact(req(valid), { env: baseEnv, fetch: f });
    expect(res.status).toBe(200);
  });
});
