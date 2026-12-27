import { generateKeyPairSync, sign } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/rate-limiter", () => ({ withRateLimit: vi.fn((handler) => handler) }));
vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn() } }));

import { answerFor, COMMANDS } from "@/lib/discord-commands";
import { logger } from "@/lib/logger";
import { withRateLimit } from "@/lib/rate-limiter";
import { POST } from "../route";

const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const PUBLIC_KEY = Buffer.from(publicKey.export({ format: "jwk" }).x!, "base64url").toString("hex");
const MODLOG = "https://discord.com/api/webhooks/2/private";
const TEXT = "Someone was rude to my friend @everyone";

const fetchMock = vi.fn();
const now = () => Math.floor(Date.now() / 1000);

/** What Discord sends: the body, signed together with the time. */
function call(body: unknown, { timestamp = String(now()), signedBody = body, headers = {} } = {}) {
  const signature = sign(null, Buffer.from(timestamp + JSON.stringify(signedBody)), privateKey).toString("hex");
  return POST(
    new NextRequest("https://app.butwalhacks.com/api/discord/interactions", {
      method: "POST",
      headers: { "x-signature-ed25519": signature, "x-signature-timestamp": timestamp, ...headers },
      body: JSON.stringify(body),
    }),
  );
}

const member = { user: { id: "42", username: "student" } };
const command = (name: string, question?: string) =>
  call({ type: 2, member, data: { name, options: question ? [{ name: "question", type: 3, value: question }] : [] } });
const sendForm = (value: string) =>
  call({
    type: 5,
    member,
    data: { custom_id: "report", components: [{ type: 10, id: 1 }, { type: 18, id: 2, component: { type: 4, id: 3, custom_id: "text", value } }] },
  });

async function privateText(res: Response): Promise<string> {
  expect(res.status).toBe(200);
  const { type, data } = await res.json();
  expect(type).toBe(4);
  expect(data.flags).toBe(64); // only the person who asked sees it
  expect(data.allowed_mentions).toEqual({ parse: [] });
  expect(data.content.length).toBeLessThanOrEqual(2000);
  return data.content;
}

beforeEach(() => {
  vi.stubEnv("DISCORD_PUBLIC_KEY", PUBLIC_KEY);
  vi.stubEnv("DISCORD_MODLOG_WEBHOOK_URL", MODLOG);
  vi.stubGlobal("fetch", fetchMock.mockReset().mockResolvedValue(new Response("{}")));
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("who may call", () => {
  it("answers PING", async () => {
    const res = await call({ type: 1 });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ type: 1 });
  });

  it.each([
    ["a body that was changed after signing", { signedBody: { type: 2 } }],
    ["another key's signature", { headers: { "x-signature-ed25519": "ab".repeat(64) } }],
    ["no signature", { headers: { "x-signature-ed25519": "" } }],
    ["a time that is not a number", { timestamp: "soon" }],
    ["a time more than five minutes old", { timestamp: String(now() - 301) }],
    ["a time more than five minutes ahead", { timestamp: String(now() + 310) }],
  ])("refuses %s", async (_what, options) => {
    expect((await call({ type: 1 }, options)).status).toBe(401);
  });

  it.each(["", "not-a-key"])("says it is not set up when the public key is %j", async (key) => {
    vi.stubEnv("DISCORD_PUBLIC_KEY", key);
    expect((await call({ type: 1 })).status).toBe(503);
  });

  it("refuses an interaction it does not know", async () => {
    expect((await call({ type: 3 })).status).toBe(400);
    expect((await call({ hello: 1 })).status).toBe(400);
  });
});

describe("commands", () => {
  it("/countdown gives Discord 15 January 2027, 9:00 in Nepal", async () => {
    const unix = Date.UTC(2027, 0, 15, 3, 15) / 1000;
    const text = await privateText(await command("countdown"));
    expect(text).toContain(`<t:${unix}:R>`);
    expect(text).toContain(`<t:${unix}:F>`);
  });

  it.each([
    ["register", "https://registration.cyberutsav.com/butwal"],
    ["schedule", "**Day 3, Sunday 17 January**"],
    ["rules", "https://www.butwalhacks.com/policies/code-of-conduct"],
  ])("/%s", async (name, part) => {
    expect(await privateText(await command(name))).toContain(part);
  });

  it("/faq answers every question it offers", async () => {
    const choices = COMMANDS.find((c) => c.name === "faq")!.options![0].choices;
    for (const { value } of choices) {
      expect(await privateText(await command("faq", value))).toBe(answerFor("faq", value));
    }
  });

  it.each([["faq", "constructor"], ["faq", undefined], ["unknown", undefined]])("/%s %s gets a polite answer", async (name, question) => {
    expect(await privateText(await command(name, question))).toContain("contact@butwalhacks.com");
  });

  it("does not count these against the rate limit", async () => {
    await command("rules");
    expect(withRateLimit).not.toHaveBeenCalled();
  });

  it("stays inside Discord's limits", () => {
    for (const { name, description, options } of COMMANDS) {
      expect(name).toMatch(/^[a-z]{1,32}$/);
      expect(description.length).toBeLessThanOrEqual(100);
      for (const { choices } of options ?? []) {
        expect(choices.length).toBeLessThanOrEqual(25);
        for (const choice of choices) expect(choice.name.length).toBeLessThanOrEqual(100);
      }
    }
  });
});

describe("/report", () => {
  it("opens a form that says who will see it", async () => {
    const { type, data } = await (await command("report")).json();
    expect(type).toBe(9);
    expect(data.title.length).toBeLessThanOrEqual(45);
    expect(JSON.stringify(data)).toContain("The moderators will see your Discord name");
  });

  it("sends the report to the private channel and thanks the person", async () => {
    expect(await privateText(await sendForm(` ${TEXT} `))).toContain("Thank you");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${MODLOG}?wait=true`);
    const body = JSON.parse(init.body);
    expect(body.allowed_mentions).toEqual({ parse: [] });
    expect(body.embeds[0].description).toBe(TEXT);
    expect(body.embeds[0].fields[0].value).toBe("<@42> (student)");
    expect(vi.mocked(withRateLimit).mock.calls[0][1]).toBe("sensitive");
    expect(await vi.mocked(withRateLimit).mock.calls[0][2]!()).toBe("discord:42");
  });

  it.each([
    ["Discord refuses it", () => fetchMock.mockResolvedValue(new Response("no", { status: 404 }))],
    ["Discord cannot be reached", () => fetchMock.mockRejectedValue(new Error("timeout"))],
  ])("tells the person when %s, and never logs the text", async (_what, fail) => {
    fail();
    const answer = await privateText(await sendForm(TEXT));
    expect(answer).toContain("was not sent");
    expect(answer).toContain("conduct@butwalhacks.com");
    expect(answer).toContain(TEXT);
    const logged = [logger.error, logger.warn, logger.info].flatMap((log) => vi.mocked(log).mock.calls.flat().map(String));
    expect(logged.length).toBeGreaterThan(0);
    expect(logged.join()).not.toContain("rude");
  });

  it("never falls back to the community channel", async () => {
    vi.stubEnv("DISCORD_MODLOG_WEBHOOK_URL", undefined);
    vi.stubEnv("DISCORD_WEBHOOK_URL", "https://discord.com/api/webhooks/1/public");
    vi.resetModules(); // lib/discord.ts reads the community address once, when it loads
    const { sendReport } = await import("@/lib/discord");
    expect(await sendReport({ text: TEXT, userId: "42", username: "student" })).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await privateText(await command("report"))).toContain("conduct@butwalhacks.com");
  });

  it("does not send an empty or a too long report", async () => {
    expect(await privateText(await sendForm("   "))).toContain("Please write");
    expect(await privateText(await sendForm("a".repeat(1501)))).toContain("Please write");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("asks a person who sends too many to wait", async () => {
    vi.mocked(withRateLimit).mockReturnValueOnce(async () => NextResponse.json({}, { status: 429 }));
    expect(await privateText(await sendForm("a".repeat(1500)))).toContain("Wait a minute");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
