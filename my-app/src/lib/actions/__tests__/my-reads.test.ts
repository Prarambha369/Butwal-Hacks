import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/auth0", () => ({ auth0: { getSession: vi.fn() } }));
vi.mock("@/utils/supabase", () => ({ createServiceClient: vi.fn() }));
vi.mock("@/lib/actions/admin", () => ({ requireMaintainer: vi.fn() }));

import { auth0 } from "@/lib/auth0";
import { createServiceClient } from "@/utils/supabase";
import { requireMaintainer } from "@/lib/actions/admin";
import * as reads from "../my-reads";

const getSession = auth0.getSession as ReturnType<typeof vi.fn>;

/** One queued result per `from(table)` call; a queued Error is a query error. */
let queue: Record<string, unknown[]>;
const from = vi.fn((table: string) => {
  const next = queue[table]?.shift() ?? null;
  const result = next instanceof Error ? { data: null, error: next } : { data: next, error: null };
  const q: Record<string, unknown> = {
    then: (resolve: (v: unknown) => void) => resolve(result),
    maybeSingle: () => Promise.resolve(result),
  };
  for (const m of ["select", "eq", "in", "or", "order", "limit"]) q[m] = vi.fn(() => q);
  return q;
});

const me = { id: "p1", bh_id: "BH-1", full_name: "A", has_completed_onboarding: true };
const card = { id: "p2", bh_id: "BH-2", full_name: "B" };

beforeEach(() => {
  vi.clearAllMocks();
  queue = {};
  getSession.mockResolvedValue({ user: { sub: "auth0|1" } });
  vi.mocked(createServiceClient).mockReturnValue({ from } as never);
});

describe("signed out", () => {
  it("returns nothing and reads nothing", async () => {
    getSession.mockResolvedValue(null);
    expect(await reads.getMyProfile()).toBeNull();
    expect(await reads.getMyTeams()).toEqual({ profileId: null, teams: [] });
    expect(await reads.getTeamJoinRequests("t1")).toEqual([]);
    expect(await reads.getMyPendingInvites()).toEqual([]);
    expect(await reads.searchHackers("abc")).toEqual([]);
    expect(await reads.getMyRegisteredEvents()).toEqual([]);
    expect(from).not.toHaveBeenCalled();
  });
});

describe("team reads", () => {
  it("refuses someone who is not on the team", async () => {
    queue = { profiles: [me], team_members: [null] };
    expect(await reads.getTeamJoinRequests("other")).toEqual([]);
    expect(from).not.toHaveBeenCalledWith("team_invites");
  });

  it("gives someone on two teams both, with who the captain is", async () => {
    const rows = ["t1", "t2"].map((id) => ({
      id,
      name: id,
      events: { title: "Demo Day" },
      team_members: [{ is_captain: true, profiles: card }],
    }));
    queue = { profiles: [me], team_members: [[{ team_id: "t1" }, { team_id: "t2" }]], teams: [rows] };
    const member = { ...card, is_captain: true };
    expect(await reads.getMyTeams()).toEqual({
      profileId: "p1",
      teams: [
        { id: "t1", name: "t1", event: "Demo Day", members: [member] },
        { id: "t2", name: "t2", event: "Demo Day", members: [member] },
      ],
    });
  });

  it("tells someone with no team that they have none", async () => {
    queue = { profiles: [me], team_members: [[]] };
    expect(await reads.getMyTeams()).toEqual({ profileId: "p1", teams: [] });
  });

  it("gives a team member the join requests with a profile card", async () => {
    const request = { id: "i", team_id: "t1", profile_id: "p2", status: "pending_approval" };
    queue = { profiles: [me, [card]], team_members: [{ id: "m" }], team_invites: [[request]] };
    expect(await reads.getTeamJoinRequests("t1")).toEqual([{ ...request, profiles: card }]);
  });
});

describe("query errors", () => {
  it("are reported, not shown as an empty list", async () => {
    queue = { profiles: [me], team_members: [new Error("down")] };
    await expect(reads.getTeamJoinRequests("t1")).rejects.toThrow("membership");

    const request = { id: "i", team_id: "t1", profile_id: "p2", status: "pending_approval" };
    queue = { profiles: [me, new Error("down")], team_members: [{ id: "m" }], team_invites: [[request]] };
    await expect(reads.getTeamJoinRequests("t1")).rejects.toThrow("profiles");

    queue = { profiles: [me], event_registrations: [new Error("down")] };
    await expect(reads.getMyRegisteredEvents()).rejects.toThrow("registrations");
  });
});

describe("own data", () => {
  it("returns the caller's profile, invites and registered events", async () => {
    queue = {
      profiles: [me, me, me],
      team_invites: [[{ id: "i" }]],
      event_registrations: [[{ event_id: "e1" }]],
      events: [[{ id: "e1", title: "E" }]],
    };
    expect(await reads.getMyProfile()).toEqual(me);
    expect(await reads.getMyPendingInvites()).toEqual([{ id: "i" }]);
    expect(await reads.getMyRegisteredEvents()).toEqual([{ id: "e1", title: "E" }]);
  });

  it("searches for a signed-in member and ignores a term that is only filter syntax", async () => {
    queue = { profiles: [me, [card], me] };
    expect(await reads.searchHackers("bh")).toEqual([card]);
    expect(await reads.searchHackers("%,()")).toEqual([]);
  });
});

describe("inviting someone whose profile is private", () => {
  it("finds them by their full BH-ID, without their name or photo", async () => {
    queue = { profiles: [me, [], { id: "p3", bh_id: "BH-26-012", full_name: "Hidden Name" }] };
    expect(await reads.searchHackers("bh-26-012")).toEqual([
      { id: "p3", bh_id: "BH-26-012", full_name: "BH-26-012", avatar_url: null },
    ]);
  });

  it.each(["Hidden", "BH-26"])("does not find them by %j", async (term) => {
    queue = { profiles: [me, [], card] };
    expect(await reads.searchHackers(term)).toEqual([]);
  });
});

describe("getRecentAuditLogs", () => {
  it("reads nothing when the maintainer check fails", async () => {
    vi.mocked(requireMaintainer).mockRejectedValueOnce(new Error("redirect"));
    await expect(reads.getRecentAuditLogs()).rejects.toThrow("redirect");
    expect(from).not.toHaveBeenCalled();
  });

  it("returns entries to a maintainer", async () => {
    queue = { audit_logs: [[{ id: "l" }]] };
    expect(await reads.getRecentAuditLogs()).toEqual([{ id: "l" }]);
  });
});
