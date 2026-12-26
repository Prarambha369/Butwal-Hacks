import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";

const sdk = vi.hoisted(() => ({ getSession: vi.fn(), middleware: vi.fn() }));
vi.mock("@auth0/nextjs-auth0/server", () => ({
  Auth0Client: class {
    getSession = sdk.getSession;
    middleware = sdk.middleware;
  },
}));
vi.mock("@/utils/supabase", () => ({ createServiceClient: vi.fn() }));
vi.mock("@/lib/suspension", () => ({ isSuspended: vi.fn(async () => false) }));
vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn() } }));

import { auth0 } from "@/lib/auth0";
import { createServiceClient } from "@/utils/supabase";

const read = vi.fn();
const eq = vi.fn();
const query = { from: () => query, select: () => query, eq: (...a: unknown[]) => (eq(...a), query), abortSignal: () => query, maybeSingle: read };
const USER = { sub: "auth0|a", name: "asha@example.com", picture: "https://example.com/provider.png" };
const ask = (path: string) => auth0.middleware(new NextRequest(`https://app.butwalhacks.com${path}`));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(createServiceClient).mockReturnValue(query as never);
  sdk.middleware.mockImplementation(async () =>
    NextResponse.json(USER, { headers: { "cache-control": "private, no-store" } }),
  );
});

describe("the /auth/profile answer", () => {
  it("carries the member's own profile name and photo next to the sign-in details", async () => {
    read.mockResolvedValue({ data: { full_name: "Asha Gurung", avatar_url: "https://example.com/mine.png" }, error: null });
    const res = await ask("/auth/profile");

    expect(await res.json()).toEqual({ ...USER, member: { full_name: "Asha Gurung", avatar_url: "https://example.com/mine.png" } });
    expect(eq).toHaveBeenCalledWith("auth0_user_id", "auth0|a");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });

  it.each([
    ["the database fails", () => read.mockResolvedValue({ data: null, error: new Error("down") })],
    ["the database client cannot be made", () => vi.mocked(createServiceClient).mockImplementation(() => { throw new Error("no key"); })],
    ["there is no profile yet", () => read.mockResolvedValue({ data: null, error: null })],
  ])("still says who is signed in when %s", async (_label, arrange) => {
    arrange();
    const res = await ask("/auth/profile");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(USER);
  });

  it.each([
    ["a signed-out visitor", "/auth/profile", 401],
    ["another sign-in route", "/auth/callback", 200],
  ])("does not touch the database for %s", async (_label, path, status) => {
    sdk.middleware.mockResolvedValue(new NextResponse(null, { status }));
    expect((await ask(path)).status).toBe(status);
    expect(createServiceClient).not.toHaveBeenCalled();
  });
});
