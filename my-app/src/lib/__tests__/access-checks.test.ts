/**
 * Each write or private read checks its caller inside the function, because a
 * server action or route can be called without going through the page.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/auth0", () => ({ auth0: { getSession: vi.fn() } }));
vi.mock("@/utils/supabase", () => ({ createServiceClient: vi.fn() }));
vi.mock("@/lib/profile-resolver", () => ({ resolveProfileId: vi.fn(), resolveProfileIdFromSub: vi.fn() }));
vi.mock("@/lib/actions/admin", () => ({ requireMaintainer: vi.fn() }));
vi.mock("@/lib/rate-limiter", () => ({ withRateLimit: <T>(h: T) => h }));
vi.mock("@/lib/discord", () => ({ notifyEventCreated: vi.fn() }));
vi.mock("@/lib/ai/pitch-generator", () => ({ generatePitch: vi.fn() }));
vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn() } }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
// Undefined means the value that ships.
const flag = vi.hoisted(() => ({ pitch: undefined as boolean | undefined }));
vi.mock("@/lib/constants", async (original) => {
  const actual = await original<typeof import("@/lib/constants")>();
  return { ...actual, get PITCH_GENERATOR_ENABLED() { return flag.pitch ?? actual.PITCH_GENERATOR_ENABLED; } };
});

import { auth0 } from "@/lib/auth0";
import { createServiceClient } from "@/utils/supabase";
import { resolveProfileId, resolveProfileIdFromSub } from "@/lib/profile-resolver";
import { requireMaintainer } from "@/lib/actions/admin";
import { generatePitch } from "@/lib/ai/pitch-generator";
import { createEvent } from "@/lib/actions/events";
import { linkProjectToTeam, submitProject } from "@/lib/actions/projects";
import { acceptTeamInvite, denyTeamInvite, getUnassignedAttendees, requestToJoinTeam } from "@/lib/actions/teams";
import { claimTrustMarker } from "@/lib/actions/issue-marker";
import { setProfileListed } from "@/lib/actions/profile";
import { GET as getMembers } from "@/app/api/members/route";
import { revalidatePath } from "next/cache";
import { POST as postPitch } from "@/app/api/ai/pitch-generator/route";
import { POST as postProject } from "@/app/api/projects/route";

const getSession = auth0.getSession as ReturnType<typeof vi.fn>;

/** Queued results per table, taken in call order. Records writes and filters. */
let queue: Record<string, unknown[]>;
let writes: [string, string, unknown][];
let filters: [string, string, unknown][];

function from(table: string) {
  let result: unknown;
  const next = () => (result ??= { error: null, data: queue[table]?.shift() ?? null });
  const q: Record<string, unknown> = {
    single: async () => next(),
    maybeSingle: async () => next(),
    then: (resolve: (v: unknown) => void) => resolve(next()),
  };
  for (const m of ["select", "in", "not", "or", "order", "limit"]) q[m] = () => q;
  q.eq = (col: string, value: unknown) => (filters.push([table, col, value]), q);
  for (const m of ["insert", "update"]) q[m] = (row: unknown) => (writes.push([table, m, row]), q);
  return q;
}

function signIn(sub = "auth0|me") {
  getSession.mockResolvedValue({ user: { sub } });
  vi.mocked(resolveProfileId).mockResolvedValue("me");
  vi.mocked(resolveProfileIdFromSub).mockResolvedValue("me");
}

beforeEach(() => {
  vi.clearAllMocks();
  queue = {};
  writes = [];
  filters = [];
  getSession.mockResolvedValue(null);
  vi.mocked(resolveProfileId).mockRejectedValue(new Error("Unauthorized"));
  vi.mocked(requireMaintainer).mockRejectedValue(new Error("Forbidden"));
  vi.mocked(createServiceClient).mockReturnValue({ from } as never);
});

const event = {
  title: "Demo Day",
  description: "d",
  start_date: "2027-01-01T00:00:00Z",
  end_date: "2027-01-02T00:00:00Z",
};
const inserted = { id: "e1", slug: "demo-day" };

describe("createEvent", () => {
  it("refuses signed out", async () => {
    expect((await createEvent(event)).success).toBe(false);
    expect(writes).toEqual([]);
  });

  it("refuses a hacker", async () => {
    signIn();
    queue = { profiles: [{ role: "hacker" }], events: [[]] };
    expect(await createEvent(event)).toMatchObject({ success: false, error: "Only event organizers can create events." });
    expect(writes).toEqual([]);
  });

  it("refuses an organizer whose events are long over", async () => {
    signIn();
    queue = {
      profiles: [{ role: "organizer" }],
      events: [[{ created_at: "2020-01-01T00:00:00Z", end_date: "2020-01-02T00:00:00Z" }]],
    };
    expect((await createEvent(event)).success).toBe(false);
    expect(writes).toEqual([]);
  });

  it("allows an organizer", async () => {
    signIn();
    queue = { profiles: [{ role: "organizer" }], events: [[], null, inserted] };
    await createEvent(event);
    expect(writes).toHaveLength(1);
  });
});

describe("linkProjectToTeam", () => {
  it("refuses signed out", async () => {
    await expect(linkProjectToTeam("p", "t")).rejects.toThrow("Unauthorized");
    expect(writes).toEqual([]);
  });

  it("refuses someone else's project", async () => {
    signIn();
    queue = { projects: [{ profile_id: "other" }] };
    await expect(linkProjectToTeam("p", "t")).rejects.toThrow("your own");
    expect(writes).toEqual([]);
  });

  it("refuses a team the caller is not on", async () => {
    signIn();
    queue = { projects: [{ profile_id: "me" }] };
    await expect(linkProjectToTeam("p", "t")).rejects.toThrow("not a member");
    expect(writes).toEqual([]);
  });

  it("allows the owner who is on the team", async () => {
    signIn();
    queue = { projects: [{ profile_id: "me" }], team_members: [{ id: "m" }] };
    await linkProjectToTeam("p", "t");
    expect(writes).toEqual([["projects", "update", { team_id: "t" }]]);
  });
});

describe("new projects with a team", () => {
  const submission = {
    title: "My project",
    description: "A long enough description",
    demoUrl: "",
    githubUrl: "",
    techStack: ["ts"],
    eventId: null,
    teamId: "11111111-1111-4111-8111-111111111111",
    rulesAccepted: true,
    publicCodeAttested: true,
  };
  const request = () =>
    new Request("https://x/api/projects", {
      method: "POST",
      body: JSON.stringify({ title: "t", description: "d", team_id: "t1", rules_accepted: true, public_code_attested: true }),
    }) as never;

  it("the action refuses a team the caller is not on", async () => {
    signIn();
    await expect(submitProject(submission)).rejects.toThrow("not a member");
    expect(writes).toEqual([]);
  });

  it("the route refuses signed out, then a team the caller is not on", async () => {
    expect((await postProject(request())).status).toBe(401);
    signIn();
    queue = { profiles: [{ id: "me" }] };
    expect((await postProject(request())).status).toBe(403);
    expect(writes).toEqual([]);
  });

  it("the route allows a team member", async () => {
    signIn();
    queue = { profiles: [{ id: "me" }], team_members: [{ id: "m" }] };
    expect((await postProject(request())).status).toBeLessThan(300);
  });
});

describe("new projects with an event", () => {
  const submission = {
    title: "My project",
    description: "A long enough description",
    demoUrl: "",
    githubUrl: "",
    techStack: ["ts"],
    eventId: "22222222-2222-4222-8222-222222222222",
    teamId: null,
    rulesAccepted: true,
    publicCodeAttested: true,
  };
  const request = () =>
    new Request("https://x/api/projects", {
      method: "POST",
      body: JSON.stringify({ title: "t", description: "d", event_id: "e1", rules_accepted: true, public_code_attested: true }),
    }) as never;

  it("refuses an event the caller never registered for", async () => {
    signIn();
    queue = { profiles: [{ id: "me" }] };
    await expect(submitProject(submission)).rejects.toThrow("Register for this event");
    expect((await postProject(request())).status).toBe(403);
    expect(writes).toEqual([]);
  });

  it("allows a registered member", async () => {
    signIn();
    queue = { profiles: [{ id: "me" }], event_registrations: [{ id: "r" }, { id: "r" }] };
    await submitProject(submission);
    expect((await postProject(request())).status).toBeLessThan(300);
  });
});

describe("getUnassignedAttendees", () => {
  it("refuses signed out", async () => {
    await expect(getUnassignedAttendees("e")).rejects.toThrow("Unauthorized");
  });

  it("refuses another organizer's event", async () => {
    signIn();
    queue = { events: [{ organizer_id: "other" }] };
    await expect(getUnassignedAttendees("e")).rejects.toThrow("Forbidden");
    expect(filters.some(([t]) => t === "event_registrations")).toBe(false);
  });

  it("allows the event's organizer", async () => {
    signIn();
    queue = { events: [{ organizer_id: "me" }], event_registrations: [[]] };
    await expect(getUnassignedAttendees("e")).resolves.toEqual([]);
  });
});

describe("claimTrustMarker", () => {
  const token = (over: object = {}) => ({
    is_claimed: false,
    expires_at: "2099-01-01T00:00:00Z",
    trust_markers: { id: "tm" },
    ...over,
  });

  it("refuses signed out", async () => {
    expect((await claimTrustMarker("t")).success).toBe(false);
    expect(writes).toEqual([]);
  });

  it.each([
    ["an unknown token", null],
    ["an expired token", token({ expires_at: "2020-01-01T00:00:00Z" })],
    ["a used token", token({ is_claimed: true })],
  ])("refuses %s", async (_what, record) => {
    signIn();
    queue = { claim_tokens: [record] };
    expect((await claimTrustMarker("t")).success).toBe(false);
    expect(writes).toEqual([]);
  });

  it("refuses a marker someone already holds", async () => {
    signIn();
    queue = { claim_tokens: [token()], trust_markers: [[]] };
    expect((await claimTrustMarker("t")).success).toBe(false);
    expect(writes.map(([t]) => t)).toEqual(["trust_markers"]);
  });

  it("claims once and marks the token used", async () => {
    signIn();
    queue = { claim_tokens: [token()], trust_markers: [[{ id: "tm" }]] };
    expect((await claimTrustMarker("t")).success).toBe(true);
    expect(writes[1]).toMatchObject(["claim_tokens", "update", { is_claimed: true, claimed_by: "me" }]);
  });
});

describe.each([
  ["acceptTeamInvite", acceptTeamInvite],
  ["denyTeamInvite", denyTeamInvite],
])("%s", (_name, respond) => {
  const invite = { team_id: "t", profile_id: "me", status: "pending" };

  it("refuses signed out", async () => {
    await expect(respond("i")).rejects.toThrow("Unauthorized");
  });

  it.each([
    ["another member's invite", { ...invite, profile_id: "other" }, "not for you"],
    ["an answered invite", { ...invite, status: "denied" }, "no longer open"],
    ["the caller's own join request", { ...invite, status: "pending_approval" }, "no longer open"],
  ])("refuses %s", async (_what, row, message) => {
    signIn();
    queue = { team_invites: [row] };
    await expect(respond("i")).rejects.toThrow(message);
    expect(writes).toEqual([]);
  });

  it("allows the recipient of a pending invite", async () => {
    signIn();
    queue = { team_invites: [invite] };
    await expect(respond("i")).resolves.toEqual({ success: true });
  });
});

it("requestToJoinTeam records a request, not an invite", async () => {
  signIn();
  await requestToJoinTeam("t");
  expect(writes[0][2]).toMatchObject({ profile_id: "me", status: "pending_approval" });
});

it("the members API reads listed profiles only, for the marketing site only", async () => {
  const res = await getMembers();
  expect(await res.json()).toEqual({ members: [], mentors: [] });
  expect(filters.filter(([, col, value]) => col === "is_listed" && value === true)).toHaveLength(2);
  expect(res.headers.get("Access-Control-Allow-Origin")).toBe("https://www.butwalhacks.com");
});

describe("setProfileListed", () => {
  it("refuses signed out and anything but true or false", async () => {
    expect((await setProfileListed(true)).success).toBe(false);
    signIn();
    expect((await setProfileListed("yes" as never)).success).toBe(false);
    expect(writes).toEqual([]);
  });

  it("switches only the signed-in member's profile and clears the cached pages", async () => {
    signIn("auth0|me");
    queue = { profiles: [{ id: "me" }] };
    expect(await setProfileListed(false)).toEqual({ success: true });
    expect(writes).toEqual([["profiles", "update", { is_listed: false }]]);
    expect(filters).toEqual([["profiles", "auth0_user_id", "auth0|me"]]);
    expect(revalidatePath).toHaveBeenCalledWith("/api/members");
    expect(revalidatePath).toHaveBeenCalledWith("/p/[slug_id]", "page");
  });

  it("does not publish an old bio with contact details in it", async () => {
    signIn();
    queue = { profiles: [{ bio: "Reach me at asha@example.com" }] };
    expect(await setProfileListed(true)).toEqual({ success: false, error: expect.stringContaining("email address") });
    expect(writes).toEqual([]);
  });

  it("says so when nothing was saved", async () => {
    signIn();
    expect((await setProfileListed(false)).success).toBe(false);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("POST /api/ai/pitch-generator", () => {
  const post = (body: object) =>
    postPitch(new NextRequest("https://x", { method: "POST", body: JSON.stringify(body) }));
  const good = { title: "My app", description: "Does something useful" };
  beforeEach(() => { flag.pitch = true; });

  it("refuses everyone while the pitch is turned off, without calling the model", async () => {
    flag.pitch = undefined;
    signIn();
    const res = await post(good);
    expect(res.status).toBe(503);
    expect((await res.json()).error).toMatch(/turned off for now/);
    expect(generatePitch).not.toHaveBeenCalled();
  });

  it("is 401 signed out", async () => {
    expect((await post(good)).status).toBe(401);
    expect(generatePitch).not.toHaveBeenCalled();
  });

  it("refuses oversized input", async () => {
    signIn();
    expect((await post({ ...good, description: "x".repeat(5001) })).status).toBe(400);
    expect(generatePitch).not.toHaveBeenCalled();
  });

  it("generates for a signed-in member", async () => {
    signIn();
    vi.mocked(generatePitch).mockResolvedValue({ pitch: "p", model: "m" });
    expect((await post(good)).status).toBe(200);
  });
});
