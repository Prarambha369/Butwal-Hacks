import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/auth0", () => ({ auth0: { getSession: vi.fn() } }));
vi.mock("@/utils/supabase", () => ({ createServiceClient: vi.fn() }));
vi.mock("@/lib/rate-limiter", () => ({ withRateLimit: <T>(h: T) => h }));
vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn() } }));

import { NextRequest } from "next/server";
import { auth0 } from "@/lib/auth0";
import { createServiceClient } from "@/utils/supabase";
import { POST, DELETE } from "../[eventId]/organizers/route";

const OTHER = "550e8400-e29b-41d4-a716-446655440000";
let caller = "main";
let matches: { id: string }[] = [];
let insertError: { code: string } | null = null;
const inserted: Record<string, unknown>[] = [];
const profileFilters: unknown[][] = [];
const deleted = vi.fn();

const from = (table: string) => {
  const chain = {
    select: () => chain,
    eq: (...args: unknown[]) => (table === "profiles" && profileFilters.push(args), chain),
    not: (...args: unknown[]) => (profileFilters.push(args), chain),
    limit: async () => ({ data: matches, error: null }),
    maybeSingle: async () => ({
      data: table === "events" ? { organizer_id: "main" } : { id: caller, role: "organizer" },
      error: null,
    }),
    insert: async (row: Record<string, unknown>) => {
      if (table === "event_organizers") inserted.push(row);
      return { error: table === "event_organizers" ? insertError : null };
    },
    delete: () => (deleted(), chain),
    then: (done: (r: unknown) => unknown) => done({ data: [{ profile_id: OTHER }], error: null }),
  };
  return chain;
};

const context = { params: Promise.resolve({ eventId: "event-a" }) };
const call = (handler: typeof POST, body: unknown) =>
  handler(new NextRequest("http://localhost/api", { method: "POST", body: JSON.stringify(body) }), context);

beforeEach(() => {
  caller = "main";
  matches = [{ id: OTHER }];
  insertError = null;
  inserted.length = 0;
  profileFilters.length = 0;
  deleted.mockClear();
  vi.mocked(createServiceClient).mockReturnValue({ from } as never);
  vi.mocked(auth0.getSession).mockResolvedValue({ user: { sub: "auth0|x" } } as never);
});

describe("adding an organizer", () => {
  it("adds a claimed, unbanned account found by BH-ID", async () => {
    const res = await call(POST, { identifier: " bh-26-012 " });
    expect(res.status).toBe(201);
    expect(inserted).toEqual([{ event_id: "event-a", profile_id: OTHER, added_by: "main" }]);
    expect(profileFilters).toEqual(
      expect.arrayContaining([["bh_id", "BH-26-012"], ["is_claimed", true], ["is_suspended", "is", true]]),
    );
  });

  it("refuses a signed-out caller, and anyone but the main organizer", async () => {
    vi.mocked(auth0.getSession).mockResolvedValueOnce(null as never);
    expect((await call(POST, { identifier: "a@b.com" })).status).toBe(401);
    // A co-organizer and a stranger look the same here: not organizer_id.
    for (caller of ["co", "stranger"]) {
      expect((await call(POST, { identifier: "a@b.com" })).status).toBe(403);
      expect((await call(DELETE, { profile_id: OTHER })).status).toBe(403);
    }
    expect(inserted).toHaveLength(0);
    expect(deleted).not.toHaveBeenCalled();
  });

  it("says no account for an unknown or unclaimed one", async () => {
    matches = [];
    const res = await call(POST, { identifier: "nobody@example.com" });
    expect(res.status).toBe(404);
    expect((await res.json()).error).toBe("No account found. Ask them to sign up first.");
    expect(inserted).toHaveLength(0);
  });

  it("refuses the main organizer and a duplicate", async () => {
    matches = [{ id: "main" }];
    expect((await call(POST, { identifier: "a@b.com" })).status).toBe(409);
    expect(inserted).toHaveLength(0);
    matches = [{ id: OTHER }];
    insertError = { code: "23505" };
    expect((await call(POST, { identifier: "a@b.com" })).status).toBe(409);
  });

  it("rejects anything that is not a BH-ID or an email", async () => {
    expect((await call(POST, { identifier: "ram" })).status).toBe(400);
  });
});

it("lets the main organizer remove a co-organizer", async () => {
  expect((await call(DELETE, { profile_id: OTHER })).status).toBe(200);
  expect(deleted).toHaveBeenCalled();
});
