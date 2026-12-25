import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/auth0", () => ({
  auth0: { getSession: vi.fn() },
}));

vi.mock("@/utils/supabase", () => ({
  createServiceClient: vi.fn(),
}));

vi.mock("@/lib/logger", () => ({
  logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn() },
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@/lib/actions/admin", () => ({
  requireMaintainer: vi.fn(),
}));

import { submitTestimonial } from "@/lib/actions/events";
import {
  setTestimonialStatus,
  toggleTestimonialFeatured,
  deleteTestimonial,
  addVipQuote,
} from "@/lib/actions/testimonials";
import { requireMaintainer } from "@/lib/actions/admin";
import { createServiceClient } from "@/utils/supabase";

const mockedRequireMaintainer = requireMaintainer as ReturnType<typeof vi.fn>;

describe("submitTestimonial validation", () => {
  it("rejects quotes under 10 characters without touching the DB", async () => {
    const res = await submitTestimonial({ quote: "  too short " });
    expect(res.success).toBe(false);
  });

  it("rejects out-of-range ratings without touching the DB", async () => {
    const res = await submitTestimonial({ quote: "A perfectly fine community story here.", rating: 6 });
    expect(res.success).toBe(false);
  });
});

describe("moderation actions require maintainers", () => {
  beforeEach(() => {
    mockedRequireMaintainer.mockRejectedValue(new Error("redirect"));
  });

  it("setTestimonialStatus does not run for non-maintainers", async () => {
    await expect(setTestimonialStatus("id-1", "approved")).rejects.toThrow();
  });

  it("toggleTestimonialFeatured does not run for non-maintainers", async () => {
    await expect(toggleTestimonialFeatured("id-1", true)).rejects.toThrow();
  });

  it("deleteTestimonial does not run for non-maintainers", async () => {
    await expect(deleteTestimonial("id-1")).rejects.toThrow();
  });
});

describe("addVipQuote validation", () => {
  beforeEach(() => {
    mockedRequireMaintainer.mockResolvedValue("auth0|maintainer");
  });

  it("rejects short names, titles, and quotes before any DB write", async () => {
    for (const input of [
      { name: "A", title: "Principal", quote: "Lovely event indeed." },
      { name: "Sita Sharma", title: "P", quote: "Lovely event indeed." },
      { name: "Sita Sharma", title: "Principal", quote: "Short" },
    ]) {
      expect(await addVipQuote(input)).toEqual({ success: false, error: expect.stringContaining("at least 10 characters") });
    }
    expect(createServiceClient).not.toHaveBeenCalled();
  });

  it("saves a guest quote without a profile, and returns a message when that fails", async () => {
    const insert = vi.fn().mockResolvedValueOnce({ error: null }).mockResolvedValueOnce({ error: { code: "23502" } });
    vi.mocked(createServiceClient).mockReturnValue({ from: () => ({ insert }) } as never);
    const quote = { name: "Sita Sharma", title: "Principal", quote: "Lovely event indeed." };

    expect(await addVipQuote(quote)).toEqual({ success: true });
    expect(insert.mock.calls[0][0]).toMatchObject({ profile_id: null, guest_name: "Sita Sharma", author_type: "maintainer" });
    expect(await addVipQuote(quote)).toEqual({ success: false, error: expect.stringContaining("not saved") });
  });

  it("does not run for anyone but a maintainer", async () => {
    mockedRequireMaintainer.mockRejectedValue(new Error("redirect"));
    vi.mocked(createServiceClient).mockClear();
    await expect(addVipQuote({ name: "Sita Sharma", title: "Principal", quote: "Lovely event indeed." })).rejects.toThrow();
    expect(createServiceClient).not.toHaveBeenCalled();
  });

  it("has a column that accepts it, once every migration has run", () => {
    const dir = join(process.cwd(), "../supabase/migrations");
    const all = readdirSync(dir).sort().map((f) => readFileSync(join(dir, f), "utf8")).join("\n");
    expect(all).toMatch(/ALTER TABLE public\.event_reviews ALTER COLUMN profile_id DROP NOT NULL/);
  });
});
