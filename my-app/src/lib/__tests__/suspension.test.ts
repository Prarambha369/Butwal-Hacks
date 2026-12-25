import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest, NextResponse } from "next/server";

const sdk = vi.hoisted(() => ({ getSession: vi.fn(), middleware: vi.fn() }));
vi.mock("@auth0/nextjs-auth0/server", () => ({
  Auth0Client: class {
    getSession = sdk.getSession;
    middleware = sdk.middleware;
  },
}));
vi.mock("@/utils/supabase", () => ({ createServiceClient: vi.fn() }));
vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn() } }));

import { createServiceClient } from "@/utils/supabase";

type Read = { data: { auth0_user_id: string }[] | null; error: unknown };
const read = vi.fn<() => Promise<Read>>();
const query = { from: () => query, select: () => query, eq: () => query, abortSignal: () => read() };

const suspendedList = (...subs: string[]) => ({ data: subs.map((s) => ({ auth0_user_id: s })), error: null });

/** Fresh modules, so each test starts with nothing cached. */
async function load() {
  vi.resetModules();
  return { ...(await import("@/lib/auth0")), ...(await import("@/lib/suspension")) };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(createServiceClient).mockReturnValue(query as never);
  sdk.getSession.mockResolvedValue({ user: { sub: "auth0|a" } });
  sdk.middleware.mockResolvedValue(NextResponse.next());
});

describe("suspended members", () => {
  it("reads a suspended member as signed out, and others as signed in", async () => {
    read.mockResolvedValue(suspendedList("auth0|a"));
    const { auth0 } = await load();
    expect(await auth0.getSession()).toBeNull();

    sdk.getSession.mockResolvedValue({ user: { sub: "auth0|b" } });
    expect(await auth0.getSession()).not.toBeNull();
    // One read serves both requests.
    expect(read).toHaveBeenCalledTimes(1);
  });

  it("lets members in when the list has never loaded", async () => {
    read.mockResolvedValue({ data: null, error: new Error("down") });
    const { auth0 } = await load();
    expect(await auth0.getSession()).not.toBeNull();
  });

  it("keeps the last list when a later read fails", async () => {
    read.mockResolvedValueOnce(suspendedList("auth0|a"));
    const { auth0, forgetSuspensions } = await load();
    expect(await auth0.getSession()).toBeNull();

    read.mockResolvedValue({ data: null, error: new Error("down") });
    forgetSuspensions();
    expect(await auth0.getSession()).toBeNull();
  });

  it("does not let a read started before a ban restore the old list", async () => {
    let finishOldRead: (value: Read) => void = () => {};
    read.mockReturnValueOnce(new Promise<Read>((resolve) => (finishOldRead = resolve)));
    read.mockResolvedValue(suspendedList("auth0|a"));
    const { auth0, forgetSuspensions } = await load();
    const early = auth0.getSession();
    await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(1));

    forgetSuspensions();
    expect(await auth0.getSession()).toBeNull();
    finishOldRead(suspendedList());
    await early;
    expect(await auth0.getSession()).toBeNull();
  });

  it("answers sign-in with a suspended page instead of looping", async () => {
    read.mockResolvedValue(suspendedList("auth0|a"));
    const { auth0 } = await load();
    const res = await auth0.middleware(new NextRequest("https://app.butwalhacks.com/auth/login"));
    expect(res.status).toBe(403);
    expect(await res.text()).toContain("/auth/logout");
    expect(sdk.middleware).not.toHaveBeenCalled();

    await auth0.middleware(new NextRequest("https://app.butwalhacks.com/auth/logout"));
    expect(sdk.middleware).toHaveBeenCalledTimes(1);
  });
});
