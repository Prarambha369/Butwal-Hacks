import { describe, it, expect } from "vitest";
import {
  ALL_FESTIVALS,
  isFestivalIndexable,
  festivalPageTitle,
  festivalMetaDescription,
  festivalNeighbours,
  festivalWeekday,
  FESTIVAL_TITLE_MAX,
  FESTIVAL_DESCRIPTION_MAX,
} from "../festivals";
import { TITLE_SUFFIX } from "../seo";

const indexable = ALL_FESTIVALS.filter(isFestivalIndexable);

describe("festival page titles and descriptions", () => {
  it("gives every indexable festival a 30–60 character title, unique", () => {
    const titles = indexable.map((f) => festivalPageTitle(f) + TITLE_SUFFIX);
    for (const t of titles) {
      expect(t.length, t).toBeGreaterThanOrEqual(30);
      expect(t.length, t).toBeLessThanOrEqual(FESTIVAL_TITLE_MAX);
    }
    expect(new Set(titles).size).toBe(titles.length);
  });

  it("gives every indexable festival a 120–160 character description, unique", () => {
    const descs = indexable.map(festivalMetaDescription);
    for (const d of descs) {
      expect(d.length, d).toBeGreaterThanOrEqual(120);
      expect(d.length, d).toBeLessThanOrEqual(FESTIVAL_DESCRIPTION_MAX);
    }
    expect(new Set(descs).size).toBe(descs.length);
  });

  it("states the dataset's own dates", () => {
    const f = ALL_FESTIVALS.find((x) => x.slug === "christmas-2083")!;
    expect(festivalMetaDescription(f)).toContain("Poush 10, 2083 BS");
    expect(festivalMetaDescription(f)).toContain("December 25, 2026");
    expect(festivalWeekday(f)).toBe("Friday");
  });

  it("links neighbours within the same BS year only", () => {
    const first = ALL_FESTIVALS.find((x) => x.slug === "nepali-new-year-2083")!;
    const { prev, next } = festivalNeighbours(first);
    expect(prev).toBeNull();
    expect(next?.bs[0]).toBe(2083);
  });
});
