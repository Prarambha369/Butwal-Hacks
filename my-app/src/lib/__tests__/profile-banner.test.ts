import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ session: vi.fn(), update: vi.fn() }));
vi.mock("@/lib/auth0", () => ({ auth0: { getSession: mocks.session } }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth0-management", () => ({ getLinkedIdentities: vi.fn() }));
vi.mock("@/utils/supabase", () => ({
  createServiceClient: () => ({
    from: () => ({
      update: (values: unknown) => ({
        eq: (column: string, value: string) => {
          mocks.update(values, column, value);
          return { select: () => ({ maybeSingle: async () => ({ data: { id: "a" }, error: null }) }) };
        },
      }),
    }),
  }),
}));

import { setProfileBanner } from "@/lib/actions/profile";

beforeEach(() => {
  mocks.update.mockClear();
  mocks.session.mockResolvedValue({ user: { sub: "auth0|me" } });
});

describe("setProfileBanner", () => {
  it("refuses a file another member uploaded", async () => {
    const result = await setProfileBanner("butwal-hacks/auth0|someone-else/banner");
    expect(result.success).toBe(false);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("refuses a signed-out caller", async () => {
    mocks.session.mockResolvedValue(null);
    expect((await setProfileBanner(null)).success).toBe(false);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("removes only the signed-in member's banner", async () => {
    expect((await setProfileBanner(null)).success).toBe(true);
    expect(mocks.update).toHaveBeenCalledWith({ banner_url: null }, "auth0_user_id", "auth0|me");
  });
});
