import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/utils/supabase", () => ({
  createServiceClient: vi.fn(),
}));

vi.mock("@/lib/logger", () => ({
  logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn() },
}));

import { createServiceClient } from "@/utils/supabase";

const mockedCreateServiceClient = createServiceClient as any;

function buildMockDb() {
  const db: Record<string, any> = {};
  const methods = ["from", "select", "eq", "maybeSingle", "order", "limit"];
  for (const m of methods) db[m] = vi.fn(() => db);
  return db;
}

const alice = { id: "p1", full_name: "Alice", avatar_url: null, bh_id: "BH-1", is_listed: true };
const hidden = { id: "p2", full_name: "Hidden Person", avatar_url: null, bh_id: "BH-2", is_listed: false };

async function load(answer: { data: unknown; error: unknown }) {
  const db = buildMockDb();
  mockedCreateServiceClient.mockReturnValue(db);
  db.maybeSingle.mockResolvedValue(answer);
  const { getProjectDetails } = await import("../project-details");
  return { db, result: await getProjectDetails("proj-1") };
}

const row = {
  id: "proj-1",
  title: "My Project",
  profiles: alice,
  teams: null,
  events: { title: "Hack", slug: "hack", is_published: true },
};

describe("getProjectDetails", () => {
  beforeEach(() => vi.clearAllMocks());

  it("asks for team members by the name the database uses", async () => {
    const { db } = await load({ data: row, error: null });
    // "members" does not exist, so the whole query failed and every page was a 404.
    expect(db.select.mock.calls[0][0]).toMatch(/team_members \( profiles/);
    expect(db.eq).toHaveBeenCalledWith("id", "proj-1");
  });

  it("names listed team members only and counts the rest", async () => {
    const teams = { id: "t1", name: "Team", team_members: [{ profiles: alice }, { profiles: hidden }] };
    const { result } = await load({ data: { ...row, teams }, error: null });
    expect(result?.team).toEqual({ id: "t1", name: "Team" });
    expect(result?.contributors.map((c) => c.full_name)).toEqual(["Alice"]);
    expect(result?.contributorCount).toBe(2);
    expect(JSON.stringify(result)).not.toContain("Hidden Person");
  });

  it("shows the submitter when there is no team", async () => {
    const { result } = await load({ data: row, error: null });
    expect(result?.contributors.map((c) => c.full_name)).toEqual(["Alice"]);
    expect(result?.event).toEqual({ title: "Hack", slug: "hack" });
  });

  it("does not name an unpublished event", async () => {
    const { result } = await load({ data: { ...row, events: { title: "Secret", slug: "secret", is_published: false } }, error: null });
    expect(result?.event).toBeNull();
    expect(JSON.stringify(result)).not.toContain("Secret");
  });

  it("returns null for an unknown project and for an address that is not an id", async () => {
    expect((await load({ data: null, error: null })).result).toBeNull();
    expect((await load({ data: null, error: { code: "22P02" } })).result).toBeNull();
    expect((await load({ data: null, error: { code: "SUPABASE_NOT_CONFIGURED" } })).result).toBeNull();
  });

  it("throws on any other database error, so a 404 is not cached", async () => {
    await expect(load({ data: null, error: { code: "57014", message: "timeout" } })).rejects.toMatchObject({ code: "57014" });
  });
});
