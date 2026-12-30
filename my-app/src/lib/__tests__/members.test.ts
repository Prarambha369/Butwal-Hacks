import { describe, it, expect } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  toDisplayRole,
  filterMembers,
  fetchExploreTotals,
  fetchExplorerMembers,
  ORG_ACCOUNT_BH_ID,
  type ExplorerMember,
} from "@/lib/members";

describe("toDisplayRole", () => {
  it("maps lowercase DB roles to directory roles", () => {
    expect(toDisplayRole("hacker")).toBe("Builder");
    expect(toDisplayRole("mentor")).toBe("Mentor");
    expect(toDisplayRole("organizer")).toBe("Organizer");
    expect(toDisplayRole("maintainer")).toBe("Organizer");
    expect(toDisplayRole("sponsor")).toBe("Sponsor");
  });

  it("defaults unknown and null roles to Builder", () => {
    expect(toDisplayRole(null)).toBe("Builder");
    expect(toDisplayRole("HACKER")).toBe("Builder");
    expect(toDisplayRole("whatever")).toBe("Builder");
  });
});

function member(overrides: Partial<ExplorerMember> = {}): ExplorerMember {
  return {
    bhId: "BH-000",
    name: "Test Member",
    role: "Builder",
    bio: "",
    skills: [],
    projects: 0,
    events: 0,
    joined: "2026-01",
    openToMentor: false,
    lookingForTeam: false,
    ...overrides,
  };
}

describe("fetchExploreTotals", () => {
  type Call = {
    table: string;
    head: boolean;
    filters: [string, string, unknown][];
  };

  function stubClient(config: {
    memberCount?: number | null;
    memberError?: unknown;
    projectRows?: unknown[];
    projectError?: unknown;
    projectCount?: number | null;
    eventsCount?: number | null;
    eventsError?: unknown;
    sponsorsCount?: number | null;
  }) {
    const calls: Call[] = [];
    const client = {
      from(table: string) {
        return {
          select(_columns: string, opts?: { count?: string; head?: boolean }) {
            const call: Call = { table, head: opts?.head === true, filters: [] };
            calls.push(call);
            if (table === "profiles") {
              return {
                not: (col: string, op: string, val: unknown) => {
                  call.filters.push([col, op, val]);
                  return {
                    neq: async (col2: string, val2: unknown) => {
                      call.filters.push([col2, "neq", val2]);
                      return { count: config.memberCount ?? 0, error: config.memberError ?? null };
                    },
                  };
                },
              };
            }
            if (table === "events") {
              return {
                eq: async (col: string, val: unknown) => {
                  call.filters.push([col, "eq", val]);
                  return { count: config.eventsCount ?? 0, error: config.eventsError ?? null };
                },
              };
            }
            if (table === "projects" && !opts?.head) {
              return Promise.resolve({
                data: config.projectRows ?? [],
                error: config.projectError ?? null,
              });
            }
            if (table === "projects") {
              return Promise.resolve({ count: config.projectCount ?? 0, error: null });
            }
            return Promise.resolve({ count: config.sponsorsCount ?? 0, error: null });
          },
        };
      },
    } as unknown as SupabaseClient;
    return { client, calls };
  }

  it("counts all profiles with a BH-ID except the org account, and published events only", async () => {
    const { client, calls } = stubClient({
      memberCount: 72,
      projectRows: [],
      projectCount: 16,
      eventsCount: 3,
      sponsorsCount: 4,
    });

    const totals = await fetchExploreTotals(client);

    expect(totals).toEqual({ members: 72, builders: 0, projects: 16, events: 3, sponsors: 4 });
    const membersCall = calls.find((c) => c.table === "profiles")!;
    expect(membersCall.filters).toEqual([
      ["bh_id", "is", null],
      ["bh_id", "neq", ORG_ACCOUNT_BH_ID],
    ]);
    const eventsCall = calls.find((c) => c.table === "events")!;
    expect(eventsCall.filters).toEqual([["is_published", "eq", true]]);
  });

  it("counts each project person once across project owners and team members", async () => {
    const { client } = stubClient({
      projectRows: [
        { profile_id: "owner-1", teams: { team_members: [{ profile_id: "owner-1" }, { profile_id: "member-2" }] } },
        { profile_id: "owner-3", teams: null },
        { profile_id: "member-2", teams: null },
      ],
    });

    const totals = await fetchExploreTotals(client);

    expect(totals.builders).toBe(3);
  });

  it("returns null for a failed count so the hero hides that tile", async () => {
    const { client } = stubClient({
      memberError: { message: "boom" },
      projectError: { message: "boom" },
      eventsError: { message: "boom" },
      projectCount: 5,
    });

    const totals = await fetchExploreTotals(client);

    expect(totals.members).toBeNull();
    expect(totals.builders).toBeNull();
    expect(totals.events).toBeNull();
    expect(totals.projects).toBe(5);
  });
});

describe("filterMembers — availability facets", () => {
  const members = [
    member({ bhId: "BH-1", name: "Mentor Maya", openToMentor: true }),
    member({ bhId: "BH-2", name: "Team Tom", lookingForTeam: true }),
    member({ bhId: "BH-3", name: "Plain Pat" }),
  ];

  it("keeps only opt-in mentors when the mentor facet is on", () => {
    const results = filterMembers(members, { openToMentor: true });
    expect(results.map((m) => m.bhId)).toEqual(["BH-1"]);
  });

  it("keeps only members seeking a team when the team facet is on", () => {
    const results = filterMembers(members, { lookingForTeam: true });
    expect(results.map((m) => m.bhId)).toEqual(["BH-2"]);
  });

  it("intersects availability facets with the role and query filters", () => {
    const withRole = filterMembers(members, { role: "Builder", openToMentor: true });
    expect(withRole.map((m) => m.bhId)).toEqual(["BH-1"]);
    const withQuery = filterMembers(members, { query: "tom", lookingForTeam: true });
    expect(withQuery.map((m) => m.bhId)).toEqual(["BH-2"]);
  });

  it("hides nobody when a facet is false (unchecked box)", () => {
    expect(filterMembers(members, { openToMentor: false, lookingForTeam: false })).toHaveLength(3);
  });
});

describe("fetchExplorerMembers", () => {
  function stubClient(
    profiles: Record<string, unknown>[],
    projects: { profile_id: string }[],
    events: { profile_id: string }[],
  ) {
    return {
      from(table: string) {
        if (table === "profiles") {
          return {
            select: () => ({
              not: () => ({
                eq: () => ({
                  limit: async () => ({ data: profiles, error: null }),
                }),
              }),
            }),
          };
        }
        const rows = table === "projects" ? projects : events;
        return {
          select: () => ({
            in: async () => ({ data: rows, error: null }),
          }),
        };
      },
    } as unknown as SupabaseClient;
  }

  const baseProfile = {
    id: "p1",
    bh_id: "BH-001",
    full_name: "Asha K",
    role: "hacker",
    bio: null,
    skills: ["React"],
    created_at: "2026-01-01T00:00:00Z",
    auth0_user_id: "auth0|1",
  };

  it("normalizes role, derives counts per profile, and maps the 031 flags", async () => {
    const client = stubClient(
      [
        { ...baseProfile, open_to_mentor: true, looking_for_team: false },
        { ...baseProfile, id: "p2", bh_id: "BH-002", role: "mentor", open_to_mentor: null, looking_for_team: true },
      ],
      [{ profile_id: "p1" }, { profile_id: "p1" }, { profile_id: "p2" }],
      [{ profile_id: "p2" }],
    );

    const members = await fetchExplorerMembers(client);
    expect(members).toHaveLength(2);
    expect(members[0]).toMatchObject({
      name: "Asha K",
      role: "Builder",
      projects: 2,
      events: 0,
      joined: "2026-01",
      openToMentor: true,
      lookingForTeam: false,
    });
    expect(members[1]).toMatchObject({
      role: "Mentor",
      projects: 1,
      events: 1,
      openToMentor: false,
      lookingForTeam: true,
    });
  });

  it("returns an empty array when the profiles query errors", async () => {
    const client = {
      from: () => ({
        select: () => ({
          not: () => ({
            eq: () => ({
              limit: async () => ({ data: null, error: { message: "boom" } }),
            }),
          }),
        }),
      }),
    } as unknown as SupabaseClient;
    expect(await fetchExplorerMembers(client)).toEqual([]);
  });
});
