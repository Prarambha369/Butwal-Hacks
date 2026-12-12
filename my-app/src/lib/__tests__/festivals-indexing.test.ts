import { describe, expect, it, vi } from "vitest";
import {
  ALL_FESTIVALS,
  MIN_UNIQUE_CONTEXT_CHARS,
  indexableFestivalSlugs,
  isFestivalIndexable,
  type FestivalEntry,
  CALENDAR_ORIGIN,
} from "@/lib/festivals";

vi.mock("@/utils/supabase", () => ({
  createServiceClient: () => {
    throw new Error("no database in tests");
  },
}));


const entry = (over: Partial<FestivalEntry>): FestivalEntry => ({
  slug: "x",
  group: "x",
  nameEn: "X",
  nameNe: "X",
  tradition: "hindu",
  bs: [2083, 1, 1],
  ad: [2026, 4, 14],
  contextEn: "A one-line description.",
  contextNe: "",
  ...over,
});

describe("festival minimum-content rule", () => {
  it("keeps a minority of pages indexed and de-indexes the rest", () => {
    const kept = ALL_FESTIVALS.filter(isFestivalIndexable).length;
    expect(kept).toBeGreaterThan(0);
    expect(kept).toBeLessThan(ALL_FESTIVALS.length / 2);
  });

  it("keeps at most one year per observance", () => {
    const years = new Map<string, Set<number>>();
    for (const f of ALL_FESTIVALS.filter(isFestivalIndexable)) {
      years.set(f.group, (years.get(f.group) ?? new Set()).add(f.bs[0]));
    }
    for (const [group, ys] of years) expect(ys.size, group).toBe(1);
  });

  it("de-indexes a feed one-liner with no sourced detail", () => {
    const slugs = indexableFestivalSlugs([entry({ slug: "a" })]);
    expect(slugs.has("a")).toBe(false);
  });

  it("keeps an entry with a sourced tithi or holiday flag", () => {
    expect(indexableFestivalSlugs([entry({ slug: "a", tithi: "Purnima" })]).has("a")).toBe(true);
    expect(indexableFestivalSlugs([entry({ slug: "b", publicHoliday: true })]).has("b")).toBe(true);
  });

  it("does not count a long description that another year reuses", () => {
    const text = "x".repeat(MIN_UNIQUE_CONTEXT_CHARS) + " 2082";
    const slugs = indexableFestivalSlugs([
      entry({ slug: "a", group: "g", bs: [2081, 1, 1], contextEn: text.replace("2082", "2081") }),
      entry({ slug: "b", group: "g", bs: [2082, 1, 1], contextEn: text }),
    ]);
    expect(slugs.size).toBe(0);
    const unique = indexableFestivalSlugs([entry({ slug: "c", contextEn: text })]);
    expect(unique.has("c")).toBe(true);
  });

  it("prefers the newest qualifying year of an observance", () => {
    const slugs = indexableFestivalSlugs([
      entry({ slug: "old", group: "g", bs: [2082, 1, 1], publicHoliday: true }),
      entry({ slug: "new", group: "g", bs: [2083, 1, 1], publicHoliday: true }),
    ]);
    expect([...slugs]).toEqual(["new"]);
  });

  it("submits exactly the indexable festival pages in the calendar sitemap", async () => {
    const { default: sitemap } = await import("../../../calendar-site/app/sitemap");
    const urls = sitemap().map((e) => e.url);
    expect(urls[0]).toBe(CALENDAR_ORIGIN);
    expect(urls.slice(1).sort()).toEqual(
      ALL_FESTIVALS.filter(isFestivalIndexable)
        .map((f) => `${CALENDAR_ORIGIN}/${f.slug}`)
        .sort(),
    );
  });

  it("lists no festival page in the main sitemap, where they only redirect", async () => {
    const { default: sitemap } = await import("@/app/sitemap");
    const urls = (await sitemap()).map((e) => new URL(e.url).pathname);
    expect(urls.filter((p) => p.startsWith("/festivals"))).toEqual([]);
    // No posts in tests: the empty, noindex /blog must not be submitted.
    expect(urls).not.toContain("/blog");
  });
});
