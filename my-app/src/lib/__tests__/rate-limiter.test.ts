import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextResponse, type NextRequest } from "next/server";

const { limit, slidingWindow } = vi.hoisted(() => ({ limit: vi.fn(), slidingWindow: vi.fn() }));
vi.mock("@upstash/redis", () => ({ Redis: { fromEnv: () => ({}) } }));
vi.mock("@upstash/ratelimit", () => ({
  Ratelimit: class {
    static slidingWindow = slidingWindow;
    limit = limit;
  },
}));

import { withRateLimit } from "@/lib/rate-limiter";

const handler = async (_request: NextRequest) => NextResponse.json({ ok: true });
const request = () =>
  new Request("http://localhost", { headers: { "x-forwarded-for": "1.2.3.4" } }) as NextRequest;

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "http://localhost");
  limit.mockResolvedValue({ success: true, remaining: 1, reset: 0 });
});
afterEach(() => vi.unstubAllEnvs());

describe("withRateLimit", () => {
  it("lets a queue through at the door, counted per signed-in account", async () => {
    await withRateLimit(handler, "checkin", async () => "auth0|organizer")(request());
    expect(slidingWindow.mock.calls[0][0]).toBeGreaterThanOrEqual(60);
    expect(limit).toHaveBeenCalledWith("auth0|organizer");
  });

  it("counts by IP when nobody is signed in or no key is given", async () => {
    await withRateLimit(handler, "checkin", async () => undefined)(request());
    await withRateLimit(handler)(request());
    expect(limit.mock.calls).toEqual([["1.2.3.4"], ["1.2.3.4"]]);
  });

  it("still refuses once the limit is reached", async () => {
    limit.mockResolvedValue({ success: false, remaining: 0, reset: Date.now() });
    const res = await withRateLimit(handler, "checkin", async () => "auth0|organizer")(request());
    expect(res.status).toBe(429);
  });
});
