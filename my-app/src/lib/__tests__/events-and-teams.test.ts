/**
 * What organizers and team members can do with events and teams, and who is
 * turned away. Server actions can be called without their page, so each one is
 * tried as the wrong person too.
 */
import type { ReactElement, ReactNode } from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/auth0", () => ({ auth0: { getSession: vi.fn() } }));
vi.mock("@/utils/supabase", () => ({ createServiceClient: vi.fn() }));
vi.mock("@/lib/profile-resolver", () => ({
  resolveProfileId: async () => "me",
  resolveProfileIdFromSub: async () => "me",
}));
vi.mock("@/lib/actions/admin", () => ({ requireMaintainer: vi.fn() }));
vi.mock("@/lib/discord", () => ({ notifyEventCreated: vi.fn() }));
vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn() } }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
// Who may create an event is a separate check; this file covers what gets stored.
vi.mock("@/lib/dashboard-access", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/dashboard-access")>()),
  organizerRedirect: () => null,
}));

import { revalidatePath } from "next/cache";
import { auth0 } from "@/lib/auth0";
import { requireMaintainer } from "@/lib/actions/admin";
import { deleteEvent, setEventPublished, updateEvent } from "@/lib/actions/event-management";
import { createEvent } from "@/lib/actions/events";
import { acceptTeamInvite, deleteTeam, removeTeamMember, sendTeamInvite } from "@/lib/actions/teams";
import { notifyEventCreated } from "@/lib/discord";
import { isoToNepalTime, parseEventTimes } from "@/lib/event-status";
import { formatDualDate } from "@/lib/nepali-date";
import { createServiceClient } from "@/utils/supabase";
import EventQrPage from "@/app/(main)/dashboard/organizer/events/[event_id]/qr/page";
import TeamPage from "@/app/(main)/teams/[team_id]/page";
import TeamsPage from "@/app/(main)/teams/page";
import TeamPortfolio from "@/components/teams/team-portfolio";

// ─── A small database: each table answers from a value or a function ─────────

interface Call {
  table: string;
  op: "select" | "insert" | "update" | "delete";
  row?: Record<string, unknown>;
  columns: string;
  eq: Record<string, unknown>;
}
type Result = { data?: unknown; count?: number; error?: { code: string } };
let answers: Record<string, Result | ((call: Call) => Result)>;
let writes: Call[];

function from(table: string) {
  const call: Call = { table, op: "select", columns: "", eq: {} };
  const run = () => {
    const answer = answers[table];
    return { data: null, count: null, error: null, ...(typeof answer === "function" ? answer(call) : answer) };
  };
  const q: Record<string, unknown> = {
    then: (resolve: (v: unknown) => void) => resolve(run()),
    single: async () => run(),
    maybeSingle: async () => run(),
    select: (columns = "") => ((call.columns ||= columns), q),
    eq: (column: string, value: unknown) => ((call.eq[column] = value), q),
  };
  for (const m of ["in", "or", "not", "neq", "order", "limit"]) q[m] = () => q;
  for (const op of ["insert", "update", "delete"] as const) {
    q[op] = (row?: Record<string, unknown>) => (Object.assign(call, { op, row }), writes.push(call), q);
  }
  return q;
}
const written = () => writes.map((w) => `${w.op} ${w.table}`);

/** Signs in with a role. The profile id is always "me". */
function signIn(role: string, email = "someone@example.com") {
  vi.mocked(auth0.getSession).mockResolvedValue({ user: { sub: "auth0|me", email, email_verified: true } } as never);
  answers.profiles = { data: { id: "me", role, full_name: "Me" } };
}

beforeEach(() => {
  vi.clearAllMocks();
  answers = {};
  writes = [];
  vi.mocked(auth0.getSession).mockResolvedValue(null);
  vi.mocked(requireMaintainer).mockRejectedValue(new Error("Forbidden"));
  vi.mocked(createServiceClient).mockReturnValue({ from } as never);
});

// ─── Event times ─────────────────────────────────────────────────────────────

const times = { start_date: "2027-01-09T09:00", end_date: "2027-01-09T17:00" };
const details = { title: "Demo Day", description: "d", location: "Butwal", ...times };

describe("event times", () => {
  it("reads what the organizer typed as Nepal time, wherever the server is", () => {
    expect(parseEventTimes(times.start_date, times.end_date)).toEqual({
      ok: true,
      value: { start_date: "2027-01-09T03:15:00.000Z", end_date: "2027-01-09T11:15:00.000Z" },
    });
    expect(isoToNepalTime("2027-01-09T03:15:00+00:00")).toBe("2027-01-09T09:00");
  });

  it.each([
    ["an end before the start", times.end_date, times.start_date],
    ["an end at the start", times.start_date, times.start_date],
    ["no end", times.start_date, ""],
    ["a date that does not exist", "2027-13-40T09:00", times.end_date],
    ["29 February in a year without one", "2027-02-29T09:00", "2027-03-03T17:00"],
    ["29 February in such a year, in UTC", "2027-02-29T09:00Z", "2027-03-03T17:00Z"],
    ["31 April with an offset", "2027-04-31T09:00:00+05:45", "2027-05-03T17:00:00+05:45"],
  ])("refuses %s", (_what, start, end) => {
    expect(parseEventTimes(start, end).ok).toBe(false);
  });

  it.each([
    ["Nepal time", "2028-02-29T09:00", "2028-02-29T03:15:00.000Z"],
    ["UTC", "2028-02-29T09:00:00.000Z", "2028-02-29T09:00:00.000Z"],
    ["an offset that lands on another day", "2028-02-29T03:00+05:45", "2028-02-28T21:15:00.000Z"],
  ])("takes a real 29 February in %s", (_what, start, start_date) => {
    expect(parseEventTimes(start, "2028-03-02T09:00Z")).toMatchObject({ ok: true, value: { start_date } });
  });

  it("stores the real moment when an event is created", async () => {
    signIn("organizer");
    answers.events = ({ op }) => (op === "insert" ? { data: { id: "e1", slug: "demo-day" } } : {});
    expect((await createEvent(details)).success).toBe(true);
    expect(writes[0].row).toMatchObject({ start_date: "2027-01-09T03:15:00.000Z", end_date: "2027-01-09T11:15:00.000Z" });
  });

  it("does not create an event that ends before it starts", async () => {
    signIn("organizer");
    const reversed = { ...details, start_date: times.end_date, end_date: times.start_date };
    expect(await createEvent(reversed)).toMatchObject({ success: false, error: "The event has to end after it starts." });
    expect(writes).toEqual([]);
  });

  it("shows an early morning in Nepal on the right day", () => {
    // 1:45 AM on 10 January in Nepal is still 9 January in London and on the server.
    expect(formatDualDate(new Date("2027-01-09T20:00:00Z"))).toMatch(/^Jan 10, 2027 \(Poush 26, 2083 BS\)$/);
  });
});

// ─── Edit, publish, delete ───────────────────────────────────────────────────

const event = {
  id: "e1",
  organizer_id: "me",
  title: "Demo Day",
  slug: "demo-day",
  start_date: "2999-01-01T00:00:00Z",
  location: null,
  is_published: false,
};

const eventActions: [string, () => Promise<{ success: boolean }>][] = [
  ["updateEvent", () => updateEvent("e1", details)],
  ["setEventPublished", () => setEventPublished("e1", true)],
  ["deleteEvent", () => deleteEvent("e1")],
];

describe.each(eventActions)("%s", (_name, act) => {
  it.each([
    ["signed out", null, "me", undefined],
    ["a hacker", "hacker", "me", undefined],
    ["the organizer of another event", "organizer", "someone-else", undefined],
    ["a maintainer without a verified staff address", "maintainer", "someone-else", undefined],
  ])("refuses %s", async (_who, role, organizer_id, email) => {
    if (role) signIn(role, email);
    answers.events = { data: { ...event, organizer_id } };
    answers.event_registrations = answers.certificates = { count: 0 };
    expect((await act()).success).toBe(false);
    expect(writes).toEqual([]);
  });

  it.each([
    ["its organizer", "organizer", "me", undefined],
    ["a maintainer", "maintainer", "someone-else", "staff@butwalhacks.com"],
  ])("allows %s", async (_who, role, organizer_id, email) => {
    signIn(role, email);
    answers.events = { data: { ...event, organizer_id } };
    answers.event_registrations = answers.certificates = { count: 0 };
    expect(await act()).toEqual({ success: true });
    expect(writes).toHaveLength(1);
    expect(writes[0]).toMatchObject({ table: "events", eq: { id: "e1" } });
  });
});

describe("updateEvent", () => {
  it("saves only the fields on the form", async () => {
    signIn("organizer");
    answers.events = { data: event };
    await updateEvent("e1", { ...details, organizer_id: "someone-else", is_published: true } as never);
    expect(Object.keys(writes[0].row!).sort()).toEqual(["description", "end_date", "location", "start_date", "title"]);
    expect(writes[0].row!.start_date).toBe("2027-01-09T03:15:00.000Z");
  });

  it("refuses an end before the start", async () => {
    signIn("organizer");
    answers.events = { data: event };
    expect((await updateEvent("e1", { ...details, end_date: "2027-01-08T09:00" })).success).toBe(false);
    expect(writes).toEqual([]);
  });
});

describe("setEventPublished", () => {
  it.each([
    ["the first time it is published", { is_published: false }, 0, 1],
    ["not again once people have registered", { is_published: false }, 3, 0],
    ["not for an event that is over", { is_published: false, start_date: "2020-01-01T00:00:00Z" }, 0, 0],
    ["not when it is already public", { is_published: true }, 0, 0],
  ])("tells Discord %s", async (_when, change, registered, messages) => {
    signIn("organizer");
    answers.events = { data: { ...event, ...change } };
    answers.event_registrations = { count: registered };
    await setEventPublished("e1", true);
    expect(notifyEventCreated).toHaveBeenCalledTimes(messages);
    // Title, date and link only: profiles are private, so no organiser name.
    if (messages) expect(Object.keys(vi.mocked(notifyEventCreated).mock.calls[0][0]).sort()).toEqual(["eventUrl", "startDate", "title"]);
  });
});

describe("deleteEvent", () => {
  it.each([
    ["someone has registered", { event_registrations: { count: 1 }, certificates: { count: 0 } }],
    ["it has certificates", { event_registrations: { count: 0 }, certificates: { count: 1 } }],
    ["the count could not be read", { event_registrations: { error: { code: "500" } }, certificates: { count: 0 } }],
  ])("keeps the event when %s", async (_why, tables) => {
    signIn("organizer");
    Object.assign(answers, tables, { events: { data: event } });
    expect((await deleteEvent("e1")).success).toBe(false);
    expect(writes).toEqual([]);
  });

  it("explains itself when a team or photo still belongs to the event", async () => {
    signIn("organizer");
    answers.event_registrations = answers.certificates = { count: 0 };
    answers.events = ({ op }) => (op === "delete" ? { error: { code: "23503" } } : { data: event });
    expect(await deleteEvent("e1")).toMatchObject({ success: false, error: expect.stringContaining("Unpublish it instead") });
  });
});

// ─── Teams ───────────────────────────────────────────────────────────────────

/** "me" on the team as captain, member or not at all, for an event run by `organizer_id`. */
function team({ captain = false, organizer_id = "someone-else", projects = 0 }) {
  answers.team_members = { data: { is_captain: captain } };
  answers.teams = { data: { event_id: "e1" } };
  answers.events = { data: { organizer_id } };
  answers.projects = { count: projects };
}

describe("deleteTeam", () => {
  it.each([
    ["the event's organizer", { organizer_id: "me" }],
    ["the captain", { captain: true }],
  ])("allows %s", async (_who, setup) => {
    team(setup);
    expect(await deleteTeam("t1")).toEqual({ success: true });
    expect(written()).toEqual(["delete team_members", "delete teams"]);
  });

  it("allows a maintainer", async () => {
    team({});
    vi.mocked(requireMaintainer).mockResolvedValue(undefined as never);
    expect((await deleteTeam("t1")).success).toBe(true);
  });

  it("refuses anyone else, including a plain member", async () => {
    team({});
    expect((await deleteTeam("t1")).success).toBe(false);
    expect(writes).toEqual([]);
  });

  it("keeps a team that has submitted a project, with its members", async () => {
    team({ captain: true, projects: 1 });
    expect((await deleteTeam("t1")).error).toContain("submitted a project");
    expect(writes).toEqual([]);
  });

  it("reports a failed delete", async () => {
    team({ captain: true });
    answers.teams = ({ op }) => (op === "delete" ? { error: { code: "500" } } : { data: { event_id: "e1" } });
    expect(await deleteTeam("t1")).toEqual({ success: false, error: "Failed to delete team." });
  });
});

describe("removeTeamMember", () => {
  it("lets a member leave, but not the captain", async () => {
    team({});
    expect((await removeTeamMember("t1", "me")).success).toBe(true);
    team({ captain: true });
    expect((await removeTeamMember("t1", "me")).success).toBe(false);
    expect(written()).toEqual(["delete team_members"]);
  });

  it("lets the event's organizer remove someone, but not a plain member", async () => {
    team({ organizer_id: "me" });
    expect((await removeTeamMember("t1", "other")).success).toBe(true);
    team({});
    expect((await removeTeamMember("t1", "other")).success).toBe(false);
    expect(writes).toHaveLength(1);
  });
});

describe("removing the captain", () => {
  it.each(["cap", "me"])("removes nobody when it cannot read whether %s is the captain", async (who) => {
    team({ organizer_id: "me" });
    answers.team_members = ({ op }) => (op === "select" ? { error: { code: "500" } } : {});
    expect(await removeTeamMember("t1", who)).toEqual({ success: false, error: "Failed to remove member." });
    expect(writes).toEqual([]);
  });

  /** The organizer ("me") removes the captain "cap"; `rest` is who is left. */
  async function removeCaptain(rest: { id: string } | null) {
    team({ organizer_id: "me" });
    answers.team_members = ({ op, eq }) =>
      op !== "select" ? {} : { data: "profile_id" in eq ? { is_captain: eq.profile_id === "cap" } : rest };
    return removeTeamMember("t1", "cap");
  }

  it("hands the team to the next member", async () => {
    expect((await removeCaptain({ id: "row2" })).success).toBe(true);
    expect(written()).toEqual(["update team_members", "delete team_members"]);
    expect(writes[0]).toMatchObject({ row: { is_captain: true }, eq: { id: "row2" } });
  });

  it("leaves it at that when nobody is left", async () => {
    expect((await removeCaptain(null)).success).toBe(true);
    expect(written()).toEqual(["delete team_members"]);
  });

  it.each([
    ["the next member cannot be read", "select", []],
    ["the next member cannot be promoted", "update", ["update team_members"]],
    ["the removal fails", "delete", ["update team_members", "delete team_members"]],
  ])("never leaves the team without a captain when %s", async (_what, failing, tried) => {
    team({ organizer_id: "me" });
    answers.team_members = ({ op, eq }) => {
      if ("profile_id" in eq && op === "select") return { data: { is_captain: eq.profile_id === "cap" } };
      return op === failing ? { error: { code: "500" } } : { data: { id: "row2" } };
    };
    expect(await removeTeamMember("t1", "cap")).toEqual({ success: false, error: "Failed to remove member." });
    expect(written()).toEqual(tried);
  });
});

describe("team invites", () => {
  it("does not let someone join a second team for the same event", async () => {
    answers.team_invites = { data: { profile_id: "me", team_id: "t2", status: "pending" } };
    answers.teams = { data: { event_id: "e1" } };
    answers.team_members = { data: [{ id: "row" }] };
    expect(await acceptTeamInvite("i1")).toMatchObject({ success: false, error: expect.stringContaining("already on a team") });
    expect(writes).toEqual([]);

    answers.team_members = { data: [] };
    expect((await acceptTeamInvite("i1")).success).toBe(true);
    expect(written()).toEqual(["insert team_members", "update team_invites"]);
    expect(revalidatePath).toHaveBeenCalledWith("/teams/t2");
  });

  it("does not invite someone who is already on the team or already invited", async () => {
    let onTeam = [{ id: "row" }];
    answers.team_members = ({ eq }) => ({ data: eq.profile_id === "me" ? { id: "mine" } : onTeam });
    answers.team_invites = { data: [] };
    expect((await sendTeamInvite("t1", "other")).success).toBe(false);
    onTeam = [];
    answers.team_invites = { data: [{ id: "invite" }] };
    expect((await sendTeamInvite("t1", "other")).success).toBe(false);
    expect(writes).toEqual([]);
  });
});

// ─── Pages ───────────────────────────────────────────────────────────────────

/** Every element a server component returned, without rendering its children components. */
function elements(node: ReactNode): ReactElement<Record<string, unknown>>[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== "object" || !("props" in node)) return [];
  const element = node as ReactElement<Record<string, unknown>>;
  return [element, ...elements(element.props.children as ReactNode)];
}
const text = (node: ReactNode): string =>
  Array.isArray(node)
    ? node.map(text).join("")
    : node && typeof node === "object" && "props" in node
      ? text((node as ReactElement<{ children?: ReactNode }>).props.children)
      : typeof node === "string" || typeof node === "number"
        ? String(node)
        : "";

const listed = { id: "p1", bh_id: "BH-26-001", full_name: "Asha Rai", avatar_url: null, is_listed: true };
const unlisted = { id: "p2", bh_id: "BH-26-002", full_name: "Private Person", avatar_url: null, is_listed: false };

describe("QR page", () => {
  it("opens with registrations, and makes the codes itself", async () => {
    answers.events = { data: { id: "e1", title: "Demo Day" } };
    answers.event_registrations = { data: [{ id: "r1", attended: false, profiles: listed }] };
    const page = elements(await EventQrPage({ params: Promise.resolve({ event_id: "e1" }) }));

    // React refuses to send a plain element with a function prop from the server.
    const handlers = page.filter((e) => typeof e.type === "string" && Object.values(e.props).some((v) => typeof v === "function"));
    expect(handlers).toEqual([]);
    const code = page.find((e) => e.props.alt === "QR code for Asha Rai");
    expect(code?.props.src).toMatch(/^data:image\/png;base64,/);
  });
});

describe("public team pages", () => {
  /** The teams table as it is in the database: asking for another column fails. */
  const teamsTable = (data: unknown) => ({ columns }: Call): Result =>
    /description/.test(columns) ? { error: { code: "42703" } } : { data };

  it("lists the teams of an event and names only listed members", async () => {
    answers.events = { data: [{ id: "e1", title: "Demo Day", slug: "demo-day", start_date: event.start_date, end_date: event.start_date }] };
    answers.teams = teamsTable([{ id: "t1", name: "Team Lumbini", event_id: "e1" }]);
    answers.team_members = { data: [{ team_id: "t1", profiles: listed }, { team_id: "t1", profiles: unlisted }] };
    const shown = text(await TeamsPage());
    expect(shown).toContain("Team Lumbini");
    expect(shown).toContain("Asha Rai +1");
    expect(shown).not.toContain("Private Person");
  });

  it("does not cache a team page whose members could not be read", async () => {
    answers.teams = teamsTable({ id: "t1", name: "Team Lumbini", events: null });
    answers.team_members = { error: { code: "500" } };
    const params = Promise.resolve({ team_id: "123e4567-e89b-12d3-a456-426614174000" });
    await expect(TeamPage({ params })).rejects.toThrow("Could not load this team");
  });

  it("gives the team page its members and projects from the server", async () => {
    answers.teams = teamsTable({ id: "t1", name: "Team Lumbini", events: { title: "Demo Day", slug: "demo-day" } });
    answers.team_members = { data: [{ profiles: listed }, { profiles: unlisted }] };
    answers.projects = { data: [{ id: "pr1", title: "Bus Tracker", description: null, cover_image: null, tech_stack: [] }] };
    const page = elements(await TeamPage({ params: Promise.resolve({ team_id: "123e4567-e89b-12d3-a456-426614174000" }) }));
    const props = page.find((e) => e.type === TeamPortfolio)!.props as unknown as Parameters<typeof TeamPortfolio>[0];
    expect(props.members.map((m) => m.full_name)).toEqual(["Asha Rai"]);

    const shown = text(TeamPortfolio(props));
    expect(shown).toContain("Team Lumbini");
    expect(shown).toContain("Bus Tracker");
    expect(shown).toContain("1 member keeps their profile private.");
    expect(shown).not.toContain("Private Person");
  });
});
