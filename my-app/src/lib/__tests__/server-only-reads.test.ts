import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect, vi } from "vitest";

const calls = vi.hoisted(() => [] as [string, ...unknown[]][]);
vi.mock("@/utils/supabase", () => ({
  createServiceClient: () => {
    const query: unknown = new Proxy(
      {},
      {
        get: (_t, method: string) =>
          method === "then"
            ? (resolve: (v: unknown) => void) => resolve({ data: [], count: 0, error: null })
            : (...args: unknown[]) => (calls.push([method, ...args]), query),
      },
    );
    return query;
  },
}));
vi.mock("@/lib/profile-resolver", () => ({ resolveProfileId: vi.fn(async () => "my-profile") }));
vi.mock("@/lib/auth0", () => ({ auth0: { getSession: vi.fn(async () => null) } }));
vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn() } }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

/** Every export of a "use server" file is an endpoint the browser can call. */
describe("modules that must not be browser-callable", () => {
  it.each([
    "profile-resolver.ts",
    "project-reads.ts",
    "actions/feedback.ts",
    "actions/impact.ts",
    "actions/project-details.ts",
  ])('%s is not "use server"', (file) => {
    expect(readFileSync(join(__dirname, "..", file), "utf8")).not.toMatch(/^\s*["']use server["']/m);
  });
});

describe("getPaginatedProjects", () => {
  it("lists the session's projects whatever ids the browser sends", async () => {
    const { getPaginatedProjects } = await import("@/lib/actions/projects");
    await getPaginatedProjects({ profileId: "someone-else", teamIds: ["t"] } as never);
    expect(calls).toContainEqual(["eq", "profile_id", "my-profile"]);
    expect(JSON.stringify(calls)).not.toContain("someone-else");
  });
});

describe("generateAnnualReport", () => {
  it("names listed members only", async () => {
    calls.length = 0;
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}")));
    const { generateAnnualReport } = await import("@/lib/actions/annual-report");
    await generateAnnualReport(2026);
    vi.unstubAllGlobals();
    expect(calls).toContainEqual(["eq", "profiles.is_listed", true]);
    expect(JSON.stringify(calls)).toContain("profiles!trust_markers_profile_id_fkey!inner");
  });
});

describe("addEventPhotos", () => {
  it("stores only files from our own Cloudinary account", async () => {
    vi.stubEnv("NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME", "ours");
    calls.length = 0;
    const { addEventPhotos } = await import("@/lib/actions/photos");
    const ok = "https://res.cloudinary.com/ours/image/upload/v1/a.jpg";
    const res = await addEventPhotos("event-1", [
      { url: ok },
      { url: "https://example.com/a.jpg" },
      { url: "https://res.cloudinary.com/theirs/image/upload/a.jpg" },
      { url: "https://res.cloudinary.com/ours/../theirs/image/upload/a.jpg" },
    ]);
    vi.unstubAllEnvs();
    expect(res).toEqual({ success: true, count: 1 });
    const rows = calls.find(([method]) => method === "insert")?.[1] as { url: string }[];
    expect(rows.map((r) => r.url)).toEqual([ok]);
  });
});
