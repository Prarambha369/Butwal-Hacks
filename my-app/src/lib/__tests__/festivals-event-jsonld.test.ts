import { describe, expect, it } from "vitest";
import { ALL_FESTIVALS, festivalEventJsonLd, isFestivalIndexable } from "@/lib/festivals";
import { siteUrl } from "@/lib/seo";

/**
 * Event markup for festival pages. It is emitted only on indexable pages (see
 * festivals-indexing.test.ts) and carries only facts the dataset holds: a
 * nationwide observance has no organizer, ticket offer or Butwal venue, so
 * none is invented.
 */
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const INDEXABLE = ALL_FESTIVALS.filter(isFestivalIndexable);

describe("festivalEventJsonLd", () => {
  it("emits valid Event JSON that survives a round trip", () => {
    for (const f of INDEXABLE) {
      const json = JSON.stringify(festivalEventJsonLd(f));
      expect(() => JSON.parse(json), f.slug).not.toThrow();
      expect(json, f.slug).not.toContain("</script");
    }
  });

  it("has Google's required event fields", () => {
    for (const f of INDEXABLE) {
      const ld = festivalEventJsonLd(f);
      const where = f.slug;
      expect(ld["@type"], where).toBe("Event");
      expect(ld["@context"], where).toBe("https://schema.org");
      expect(ld.name.length, where).toBeGreaterThan(0);
      expect(ld.description, where).toBeTruthy();
      expect(ld.startDate, where).toMatch(ISO_DATE);
      expect(ld.endDate, where).toMatch(ISO_DATE);
      expect(ld.url, where).toBe(`${siteUrl}/festivals/${f.slug}`);
      expect(ld.location["@type"], where).toBe("Place");
      expect(ld.location.address.addressCountry, where).toBe("NP");
    }
  });

  it("derives startDate from the authoritative AD date", () => {
    for (const f of INDEXABLE) {
      const [y, m, d] = f.ad;
      const expected = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      expect(festivalEventJsonLd(f).startDate, f.slug).toBe(expected);
    }
  });

  it("never invents an organizer, performer, offer, venue or image", () => {
    for (const f of ALL_FESTIVALS) {
      const ld = festivalEventJsonLd(f) as Record<string, unknown>;
      for (const key of ["performer", "organizer", "offers", "image", "isAccessibleForFree"]) {
        expect(ld, `${f.slug}.${key}`).not.toHaveProperty(key);
      }
      expect(JSON.stringify(ld.location), f.slug).not.toContain("Butwal");
    }
  });
});
