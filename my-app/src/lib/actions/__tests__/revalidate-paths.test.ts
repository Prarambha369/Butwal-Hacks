import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/actions/admin", () => ({ requireMaintainer: vi.fn() }));
vi.mock("@/lib/profile-resolver", () => ({ resolveProfileId: vi.fn(async () => "p1") }));
vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn() } }));
vi.mock("@/utils/supabase", () => ({
  createServiceClient: () => {
    const query: unknown = new Proxy(
      {},
      {
        get: (_t, method: string) =>
          method === "then"
            ? (resolve: (v: unknown) => void) => resolve({ data: { event_id: "e1" }, error: null })
            : () => query,
      },
    );
    return query;
  },
}));

import { revalidatePath } from "next/cache";
import { deletePost, savePost } from "@/lib/actions/blog";
import { deletePhoto, setPhotoCover, setPhotoStatus } from "@/lib/actions/photos";

// A pattern path only matches with its route group, so it must name the real folder.
const BLOG = "/(main)/blog/[slug]";
const EVENT = "/(main)/events/[slug]";

beforeEach(() => vi.clearAllMocks());

describe("revalidated page patterns", () => {
  it.each([BLOG, EVENT])("%s is a real page", (path) => {
    expect(existsSync(join(__dirname, "../../../app", path, "page.tsx"))).toBe(true);
  });

  it.each([
    ["savePost", () => savePost({ slug: "a", title: "A" } as never), BLOG],
    ["deletePost", () => deletePost("1"), BLOG],
    ["setPhotoStatus", () => setPhotoStatus("1", "rejected"), EVENT],
    ["setPhotoCover", () => setPhotoCover("1"), EVENT],
    ["deletePhoto", () => deletePhoto("1"), EVENT],
  ])("%s refreshes it", async (_name, run, path) => {
    await run();
    expect(revalidatePath).toHaveBeenCalledWith(path, "page");
  });
});
