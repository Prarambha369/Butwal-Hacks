import { beforeEach, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ rows: {} as Record<string, unknown> }));

vi.mock("@/utils/supabase", () => ({
  createClient: () => ({}),
  createServiceClient: () => ({
    from: (table: string) => {
      const answer = () => Promise.resolve({ data: db.rows[table] ?? null, error: null });
      const query = {
        select: () => query,
        eq: () => query,
        order: () => query,
        single: answer,
        maybeSingle: answer,
        then: (done: (value: unknown) => unknown) => answer().then(done),
      };
      return query;
    },
  }),
}));

import { generateMetadata as projectMetadata } from "@/app/(main)/projects/[id]/page";
import { generateMetadata as teamMetadata } from "@/app/(main)/teams/[team_id]/page";

const event = { title: "HackDay Butwal", slug: "hackday", is_published: true };
const cover = "https://res.cloudinary.com/bh/image/upload/sanket.png";
const project = { title: "Sanket", description: `${"word ".repeat(40)}end`, cover_image: cover };
const forProject = () => projectMetadata({ params: Promise.resolve({ id: "p1" }) });
const forTeam = () => teamMetadata({ params: Promise.resolve({ team_id: "t1" }) });

beforeEach(() => {
  db.rows = {};
});

it("names the project and its event, with a description cut at a word", async () => {
  db.rows.projects = { ...project, events: event, teams: null, profiles: null };
  const meta = await forProject();
  expect(meta.title).toBe("Sanket, built at HackDay Butwal");
  expect(meta.description!.length).toBeLessThanOrEqual(156);
  expect(meta.description).toMatch(/word…$/);
  expect(JSON.stringify(meta.openGraph)).toContain("w_1200/sanket.png");
});

it("names the team, its project and its event", async () => {
  db.rows = { teams: { id: "t1", name: "Byte Sathi", events: event }, team_members: [], projects: [project] };
  const meta = await forTeam();
  expect(meta.title).toBe("Byte Sathi");
  expect(meta.description).toBe("Byte Sathi built Sanket at HackDay Butwal.");
});

it("keeps an unpublished event out of both", async () => {
  const hidden = { ...event, is_published: false };
  db.rows.projects = { ...project, events: hidden, teams: null, profiles: null };
  expect((await forProject()).title).toBe("Sanket");
  db.rows = { teams: { id: "t1", name: "Byte Sathi", events: hidden }, team_members: [], projects: [] };
  expect(JSON.stringify(await forTeam())).not.toContain("HackDay");
});

it("stays generic for a missing project or team", async () => {
  expect((await forProject()).title).toBe("Project");
  expect((await forTeam()).title).toBe("Team");
});
