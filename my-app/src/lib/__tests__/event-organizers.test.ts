import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn() } }));

import { runsEvent, coEventIds, onlyRunBy, organizerTimelines } from "@/lib/event-organizers";
import { organizerRedirect } from "@/lib/dashboard-access";

/** event_organizers holding one row: "co" on event "a". */
function db(error: { code: string } | null = null, endDate = new Date().toISOString()) {
  const filters: Record<string, unknown> = {};
  const rows = () =>
    [{ event_id: "a", profile_id: "co", events: { end_date: endDate } }].filter((r) =>
      Object.entries(filters).every(([k, v]) => r[k as "event_id" | "profile_id"] === v),
    );
  const chain = {
    select: () => chain,
    eq: (k: string, v: unknown) => ((filters[k] = v), chain),
    maybeSingle: async () => ({ data: error ? null : (rows()[0] ?? null), error }),
    then: (done: (r: unknown) => unknown) => done({ data: error ? null : rows(), error }),
  };
  return { from: () => chain } as never;
}

const eventA = { id: "a", organizer_id: "main" };
const eventB = { id: "b", organizer_id: "other" };

describe("runsEvent", () => {
  it("accepts the main organizer and a co-organizer, refuses a stranger", async () => {
    expect(await runsEvent(db(), "main", eventA)).toBe(true);
    expect(await runsEvent(db(), "co", eventA)).toBe(true);
    expect(await runsEvent(db(), "stranger", eventA)).toBe(false);
    expect(await runsEvent(db(), null, eventA)).toBe(false);
  });

  it("gives a co-organizer of one event nothing on another", async () => {
    expect(await runsEvent(db(), "co", eventB)).toBe(false);
  });

  it("ends a co-organizer's access 7 days after the event, or with an unreadable date", async () => {
    const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
    expect(await runsEvent(db(null, ago(6)), "co", eventA)).toBe(true);
    for (const end of [ago(8), "not-a-date"]) {
      expect(await runsEvent(db(null, end), "co", eventA)).toBe(false);
      expect(await coEventIds(db(null, end), "co")).toEqual([]);
      expect(await runsEvent(db(null, end), "main", eventA)).toBe(true);
    }
  });

  it("on a database error refuses co-organizers and still admits the main organizer", async () => {
    const broken = db({ code: "42P01" });
    expect(await runsEvent(broken, "co", eventA)).toBe(false);
    expect(await coEventIds(broken, "co")).toEqual([]);
    expect(await runsEvent(broken, "main", eventA)).toBe(true);
  });
});

it("onlyRunBy adds co-organized events to the main organizer filter", () => {
  const q = { eq: vi.fn(() => q), or: vi.fn(() => q) };
  onlyRunBy(q, "me", []);
  expect(q.eq).toHaveBeenCalledWith("organizer_id", "me");
  onlyRunBy(q, "me", ["a", "b"]);
  expect(q.or).toHaveBeenCalledWith("organizer_id.eq.me,id.in.(a,b)");
});

it("organizerTimelines is null when the person's own events cannot be read", async () => {
  expect(await organizerTimelines(db({ code: "XX000" }), "main", "organizer")).toBeNull();
});

describe("dashboard access for a co-organizer with the hacker role", () => {
  const now = new Date("2026-06-20T00:00:00Z");
  const open = { created_at: "2026-06-01T00:00:00Z", end_date: "2026-06-19T00:00:00Z" };
  const old = { created_at: "2026-01-01T00:00:00Z", end_date: "2026-01-02T00:00:00Z" };
  const hacker = { role: "hacker", email: "a@example.com", emailVerified: true };

  it("opens while a co-organized event is inside its window", () => {
    expect(organizerRedirect(hacker, [], now, [open])).toBeNull();
  });

  it("stays shut afterwards, and with no co-organized event", () => {
    expect(organizerRedirect(hacker, [], now, [old])).not.toBeNull();
    expect(organizerRedirect(hacker, [], now)).not.toBeNull();
  });
});
