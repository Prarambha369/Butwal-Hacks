import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;
const db: Record<string, Row[]> = {};

// Filters rows for real, so a link that followed the wrong id would show.
function table(name: string) {
  let rows = db[name] ?? [];
  const query = {
    select: () => query,
    order: () => query,
    limit: () => query,
    eq: (key: string, value: unknown) => ((rows = rows.filter((r) => r[key] === value)), query),
    in: (key: string, values: unknown[]) => ((rows = rows.filter((r) => values.includes(r[key]))), query),
    or: (filter: string) => {
      const [, own, teams] = filter.match(/^profile_id\.eq\.([^,]+),team_id\.in\.\((.*)\)$/)!;
      rows = rows.filter((r) => r.profile_id === own || teams.split(",").includes(r.team_id as string));
      return query;
    },
    single: async () => ({ data: rows[0] ?? null, error: rows[0] ? null : { code: "PGRST116" } }),
    maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
    then: (resolve: (value: { data: Row[]; error: null }) => unknown) => resolve({ data: rows, error: null }),
  };
  return query;
}

vi.mock("@/utils/supabase", () => ({ createServiceClient: () => ({ from: table }) }));

import { getPublicProfile } from "../profile-public";

const person = (id: string, name: string, extra: Row = {}) => ({
  id, bh_id: `BH-${id}`, full_name: name, is_listed: true, is_claimed: false, avatar_url: null,
  email: "private@example.com", ...extra,
});

beforeEach(() => {
  const event = { id: "ev", title: "HackDay Butwal", slug: "hackday-butwal", start_date: "2026-01-17T00:00:00Z", is_published: true };
  Object.assign(db, {
    profiles: [person("a", "Asha Thapa"), person("b", "Bibek Thapa", { is_claimed: true }), person("c", "Private Thapa", { is_listed: false })],
    events: [event],
    event_registrations: [
      { profile_id: "a", event_id: "ev", checked_in: true },
      { profile_id: "b", event_id: "ev", checked_in: false },
    ],
    team_members: [
      { profile_id: "a", team_id: "t1", teams: { name: "Alpha", event_id: "ev" } },
      { profile_id: "b", team_id: "t2", teams: { name: "Beta", event_id: "ev" } },
    ],
    projects: [
      { id: "p1", title: "Alpha app", team_id: "t1", profile_id: null, github_url: "https://github.com/x/alpha" },
      { id: "p2", title: "Beta app", team_id: "t2", profile_id: null },
    ],
    certificates: [
      { profile_id: "a", event_id: "ev", certificate_number: "NUM-A", award: "1st Prize", events: event },
      { profile_id: "b", event_id: "ev", certificate_number: "NUM-B", award: "3rd Prize", events: event },
    ],
    photos: [
      { id: "ph1", uploader_id: "a", status: "approved", url: "https://example.com/a.jpg", events: event },
      { id: "ph2", uploader_id: "a", status: "pending", url: "https://example.com/b.jpg", events: event },
    ],
  });
});

describe("getPublicProfile", () => {
  it("keeps two people with one surname on their own team, project and prize", async () => {
    const a = (await getPublicProfile("BH-a"))!;
    const b = (await getPublicProfile("BH-b"))!;

    expect(a.events).toMatchObject([{ slug: "hackday-butwal", checkedIn: true, teams: [{ id: "t1", name: "Alpha" }], prizes: ["1st Prize"] }]);
    expect(a.projects).toMatchObject([{ id: "p1", eventId: "ev", github: "https://github.com/x/alpha" }]);
    expect(b.events).toMatchObject([{ checkedIn: false, registered: true, teams: [{ id: "t2" }], prizes: ["3rd Prize"] }]);
    expect(b.projects.map((p) => p.id)).toEqual(["p2"]);
  });

  it("gives no certificate link or number before the claim, and a link after it", async () => {
    const unclaimed = (await getPublicProfile("BH-a"))!;
    expect(unclaimed.certificates).toEqual([{ event: "HackDay Butwal", award: "1st Prize", claimed: false, href: null }]);
    expect(JSON.stringify(unclaimed)).not.toMatch(/NUM-A|private@example\.com/);

    const claimed = (await getPublicProfile("BH-b"))!;
    expect(claimed.certificates[0].href).toBe("/verify/NUM-B");
  });

  it("shows only approved photos", async () => {
    expect((await getPublicProfile("BH-a"))!.photos.map((p) => p.id)).toEqual(["ph1"]);
  });

  it("is nothing for a private profile", async () => {
    expect(await getPublicProfile("BH-c")).toBeNull();
  });
});
