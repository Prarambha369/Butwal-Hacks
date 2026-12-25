/**
 * A room at an event shares one address, so these routes count the signed-in
 * account. The address is only the fallback for a caller who is not signed in.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const h = vi.hoisted(() => {
  process.env.UPSTASH_REDIS_REST_URL = "https://redis.invalid";
  return { limit: vi.fn(async (_key: string) => ({ success: false, remaining: 0, reset: Date.now() + 1000 })) };
});

vi.mock("@upstash/redis", () => ({ Redis: { fromEnv: () => ({}) } }));
vi.mock("@upstash/ratelimit", () => ({
  Ratelimit: class {
    static slidingWindow = vi.fn();
    limit = h.limit;
  },
}));
vi.mock("@/lib/auth0", () => ({ auth0: { getSession: vi.fn() } }));
vi.mock("@/utils/supabase", () => ({ createServiceClient: vi.fn() }));

import { auth0 } from "@/lib/auth0";
import { POST as createTeam } from "@/app/api/teams/route";
import { GET as registrationStatus, POST as register } from "@/app/api/events/register/route";
import { POST as issueMarker } from "@/app/api/v1/issue-marker/route";

type Handler = (req: NextRequest) => Promise<Response>;
const routes: [string, Handler, string][] = [
  ["creating a team", createTeam as Handler, "POST"],
  ["registering for an event", register as Handler, "POST"],
  ["reading a registration", registrationStatus as Handler, "GET"],
  ["issuing a marker", issueMarker as Handler, "POST"],
];

const call = (handler: Handler, method: string) =>
  handler(new NextRequest("http://localhost/api", { method, headers: { "x-forwarded-for": "10.0.0.1" } }));

describe.each(routes)("%s", (_name, handler, method) => {
  beforeEach(() => h.limit.mockClear());

  it("counts each account on its own", async () => {
    for (const sub of ["auth0|a", "auth0|b"]) {
      vi.mocked(auth0.getSession).mockResolvedValue({ user: { sub } } as never);
      expect((await call(handler, method)).status).toBe(429);
    }
    expect(h.limit.mock.calls.map(([key]) => key)).toEqual(["auth0|a", "auth0|b"]);
  });

  it("falls back to the address when nobody is signed in", async () => {
    vi.mocked(auth0.getSession).mockResolvedValue(null);
    await call(handler, method);
    expect(h.limit).toHaveBeenCalledWith("10.0.0.1");
  });
});
