import { beforeEach, describe, expect, it, vi } from "vitest";

const { redirectMock, notFoundMock } = vi.hoisted(() => ({
  redirectMock: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
  notFoundMock: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
}));

vi.mock("next/navigation", () => ({
  redirect: redirectMock,
  notFound: notFoundMock,
}));
vi.mock("@/lib/auth0", () => ({ auth0: { getSession: vi.fn() } }));
vi.mock("@/utils/supabase", () => ({ createServiceClient: vi.fn() }));
vi.mock("../event-tabs", () => ({ EventTabs: () => null }));

import { auth0 } from "@/lib/auth0";
import { createServiceClient } from "@/utils/supabase";
import EventChildrenLayout from "../layout";

const params = Promise.resolve({ event_id: "evt-1" });

function setup({
  user,
  profile,
  event,
}: {
  user: Record<string, unknown> | null;
  profile: { id: string; role: string } | null;
  event: { organizer_id: string } | null;
}) {
  vi.mocked(auth0.getSession).mockResolvedValue(user ? ({ user } as never) : null);
  vi.mocked(createServiceClient).mockReturnValue({
    from(table: string) {
      const q = {
        select: () => q,
        eq: () => q,
        maybeSingle: async () => {
          if (table === "profiles") return { data: profile, error: null };
          if (table === "events") return { data: event, error: null };
          throw new Error(`Unexpected table: ${table}`);
        },
      };
      return q;
    },
  } as never);
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("EventChildrenLayout", () => {
  it("allows a verified staff maintainer who owns the event", async () => {
    setup({
      user: { sub: "auth0|m1", email: "staff@butwalhacks.com", email_verified: true },
      profile: { id: "profile-m1", role: "maintainer" },
      event: { organizer_id: "profile-m1" },
    });

    const node = await EventChildrenLayout({ children: "ok", params });
    expect(node).toBeTruthy();
    expect(redirectMock).not.toHaveBeenCalled();
  });

  it("redirects a verified maintainer who does not own the event", async () => {
    setup({
      user: { sub: "auth0|m1", email: "staff@butwalhacks.com", email_verified: true },
      profile: { id: "profile-m1", role: "maintainer" },
      event: { organizer_id: "profile-other" },
    });

    await expect(EventChildrenLayout({ children: "ok", params })).rejects.toThrow(
      "REDIRECT:/dashboard",
    );
  });

  it("redirects a maintainer without a verified staff address", async () => {
    setup({
      user: { sub: "auth0|m2", email: "staff@butwalhacks.com", email_verified: false },
      profile: { id: "profile-m2", role: "maintainer" },
      event: { organizer_id: "profile-m2" },
    });

    await expect(EventChildrenLayout({ children: "ok", params })).rejects.toThrow(
      "REDIRECT:/dashboard/hacker",
    );

    setup({
      user: { sub: "auth0|m3", email: "personal@example.com", email_verified: true },
      profile: { id: "profile-m3", role: "maintainer" },
      event: { organizer_id: "profile-m3" },
    });

    await expect(EventChildrenLayout({ children: "ok", params })).rejects.toThrow(
      "REDIRECT:/dashboard/hacker",
    );
  });

  it("allows an organizer who owns the event", async () => {
    setup({
      user: { sub: "auth0|o1", email: "org@example.com", email_verified: true },
      profile: { id: "profile-o1", role: "organizer" },
      event: { organizer_id: "profile-o1" },
    });

    const node = await EventChildrenLayout({ children: "ok", params });
    expect(node).toBeTruthy();
    expect(redirectMock).not.toHaveBeenCalled();
  });

  it("redirects a hacker", async () => {
    setup({
      user: { sub: "auth0|h1", email: "hacker@example.com", email_verified: true },
      profile: { id: "profile-h1", role: "hacker" },
      event: { organizer_id: "profile-h1" },
    });

    await expect(EventChildrenLayout({ children: "ok", params })).rejects.toThrow(
      "REDIRECT:/dashboard/hacker",
    );
  });
});
