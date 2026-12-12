import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ALL_FESTIVALS,
  CALENDAR_ORIGIN,
  festivalCards,
  festivalEventJsonLd,
  festivalHref,
  festivalUrl,
  isFestivalIndexable,
} from "@/lib/festivals";
import { staticRedirectsFile } from "@/lib/static-site";
import { SITES } from "../../../scripts/indexnow.mjs";

/**
 * The festival calendar is its own static site (scripts/build-calendar.mjs).
 * These pin the pieces that have to agree across files: canonical URLs, the
 * redirect from the main site, the committed share cards and the IndexNow key.
 */
const PUBLIC = path.join(process.cwd(), "calendar-site/public");
const INDEXABLE = ALL_FESTIVALS.filter(isFestivalIndexable);

describe("festival calendar site", () => {
  it("is the canonical home of every festival page", () => {
    expect(CALENDAR_ORIGIN).toBe(SITES.calendar.origin);
    expect(festivalUrl("dashain-2083")).toBe("https://calendar.butwalhacks.com/dashain-2083");
    // Outside the calendar build, links leave for the calendar host.
    expect(festivalHref("dashain-2083")).toBe(festivalUrl("dashain-2083"));
  });

  it("is where the main site sends /festivals and /festivals/<slug>, permanently", () => {
    const lines = staticRedirectsFile().split("\n");
    expect(lines).toContain("/festivals https://calendar.butwalhacks.com/ 301");
    expect(lines).toContain("/festivals/:slug https://calendar.butwalhacks.com/:slug 301");
  });

  it("has both share cards on disk for every indexable festival, and no others", () => {
    const expected = INDEXABLE.flatMap((f) => [`${f.slug}.png`, `${f.slug}-square.png`]).sort();
    expect(fs.readdirSync(path.join(PUBLIC, "festival-cards")).sort()).toEqual(expected);
  });

  it("uses a festival's own cards as its Event image", () => {
    for (const f of INDEXABLE) {
      const cards = festivalCards(f)!;
      expect(festivalEventJsonLd(f).image, f.slug).toEqual([cards.wide, cards.square]);
      expect(cards.wide, f.slug).toBe(`${CALENDAR_ORIGIN}/festival-cards/${f.slug}.png`);
    }
    const plain = ALL_FESTIVALS.find((f) => !isFestivalIndexable(f))!;
    expect(festivalCards(plain)).toBeNull();
  });

  it("ships the IndexNow key file the submit script points at", () => {
    const file = path.join(PUBLIC, `${SITES.calendar.key}.txt`);
    expect(fs.readFileSync(file, "utf8")).toBe(SITES.calendar.key);
    expect(SITES.calendar.key).not.toBe(SITES.www.key);
  });
});
