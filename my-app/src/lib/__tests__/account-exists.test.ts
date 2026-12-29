import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/utils/supabase", () => ({ createServiceClient: vi.fn() }));
vi.mock("@/lib/auth0", () => ({ auth0: { getSession: vi.fn() } }));

import { createServiceClient } from "@/utils/supabase";
import { auth0 } from "@/lib/auth0";
import { getAccountExistsContext } from "@/lib/account-exists";

const mockedClient = createServiceClient as unknown as ReturnType<typeof vi.fn>;
const mockedSession = auth0.getSession as unknown as ReturnType<typeof vi.fn>;

function db(result: { data: unknown; error?: unknown } | Error) {
  const calls: Array<[string, unknown]> = [];
  const q: Record<string, ReturnType<typeof vi.fn>> = {};
  for (const m of ["from", "select", "is", "eq"]) {
    q[m] = vi.fn((column: string, value: unknown) => {
      if (m === "is" || m === "eq") calls.push([`${m}:${column}`, value]);
      return q;
    });
  }
  q.maybeSingle = vi.fn(() =>
    result instanceof Error ? Promise.reject(result) : Promise.resolve(result),
  );
  return { q, calls };
}

describe("getAccountExistsContext", () => {
  beforeEach(() => vi.clearAllMocks());

  it("explains verification when an unverified login matches a prepared profile", async () => {
    mockedSession.mockResolvedValue({
      user: { email: "Claim.Me@Example.com", email_verified: false },
    });
    const { q, calls } = db({ data: { id: "prepared-profile" } });
    mockedClient.mockReturnValue(q);

    await expect(getAccountExistsContext()).resolves.toEqual({
      reason: "verify-prepared-profile",
      email: "claim.me@example.com",
    });
    expect(calls).toEqual([
      ["is:auth0_user_id", null],
      ["eq:email", "claim.me@example.com"],
    ]);
  });

  it("finds a prepared Gmail profile written another way", async () => {
    mockedSession.mockResolvedValue({ user: { email: "claimme@gmail.com", email_verified: false } });
    const q = { from: () => q, select: () => q, is: () => q, ilike: async () => ({ data: [{ email: "claim.me+x@gmail.com" }] }) };
    mockedClient.mockReturnValue(q);

    await expect(getAccountExistsContext()).resolves.toMatchObject({ reason: "verify-prepared-profile" });
  });

  it.each([
    [["f.gurung@gmail.com", "fg.urung@gmail.com"], "ambiguous-prepared-profile"],
    [["f.gurung@gmail.com", "fgurung@gmail.com"], "verify-prepared-profile"],
  ])("with prepared rows %j says %s", async (emails, reason) => {
    mockedSession.mockResolvedValue({ user: { email: "fgurung@gmail.com", email_verified: false } });
    const q = { from: () => q, select: () => q, is: () => q, ilike: async () => ({ data: emails.map((email) => ({ email })) }) };
    mockedClient.mockReturnValue(q);

    await expect(getAccountExistsContext()).resolves.toMatchObject({ reason });
  });

  it("keeps the different-sign-in-method message when the email is verified", async () => {
    mockedSession.mockResolvedValue({
      user: { email: "taken@example.com", email_verified: true },
    });
    const { q } = db({ data: { id: "other-profile" } });
    mockedClient.mockReturnValue(q);

    await expect(getAccountExistsContext()).resolves.toEqual({
      reason: "other-sign-in-method",
      email: "taken@example.com",
    });
    expect(mockedClient).not.toHaveBeenCalled();
  });

  it("keeps the different-sign-in-method message when no prepared profile exists", async () => {
    mockedSession.mockResolvedValue({
      user: { email: "other@example.com", email_verified: false },
    });
    const { q } = db({ data: null });
    mockedClient.mockReturnValue(q);

    await expect(getAccountExistsContext()).resolves.toEqual({
      reason: "other-sign-in-method",
      email: "other@example.com",
    });
  });

  it("falls back to the generic message when the lookup fails", async () => {
    mockedSession.mockResolvedValue({
      user: { email: "oops@example.com", email_verified: false },
    });
    const { q } = db(new Error("db down"));
    mockedClient.mockReturnValue(q);

    await expect(getAccountExistsContext()).resolves.toEqual({
      reason: "other-sign-in-method",
      email: "oops@example.com",
    });
  });

  it("uses the generic message without a session", async () => {
    mockedSession.mockResolvedValue(null);

    await expect(getAccountExistsContext()).resolves.toEqual({
      reason: "other-sign-in-method",
      email: null,
    });
  });
});
