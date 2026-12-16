import { describe, expect, it } from "vitest";
import { EVENT_FACTS, eventPageJsonLd } from "@/lib/event-page-schema";
import { EVENT_SHARE_BANNERS } from "@/lib/event-share-banners";
import { ALL_FESTIVALS, festivalEventJsonLd, isFestivalIndexable } from "@/lib/festivals";
import { SITE_OG_IMAGE } from "@/lib/seo";

/**
 * Search Console's Events report flags three optional fields: image,
 * location.address and offers.validFrom. Every Event object the site emits
 * (the published events and the indexable festival pages) must carry them.
 */
type EventLd = {
  "@type": string;
  url: string;
  image?: string[];
  location?: { address?: { "@type": string; addressCountry?: string } };
  offers?: { validFrom?: string; url?: string };
};

// The published events rows, trimmed to what the builder reads.
const EVENT_ROWS = [
  {
    slug: "hackday-butwal",
    title: "HackDay Butwal",
    start_date: "2026-01-17T02:15:00+00:00",
    end_date: "2026-01-17T12:45:00+00:00",
    location: "Lumbini World School, Tillottama-13, Madhawaliya, Butwal, Lumbini Province 32903, Nepal",
    created_at: "2026-10-13T21:17:53+00:00",
  },
  {
    slug: "daydream-butwal",
    title: "Daydream Butwal",
    start_date: "2025-10-10T10:00:00+00:00",
    end_date: "2025-10-11T18:35:00+00:00",
    location: "Arambha Resort, Butwal, Nepal",
    created_at: "2026-09-26T12:56:37+00:00",
  },
  {
    slug: "cyberutsav-lumbini",
    title: "CyberUtsav Lumbini",
    start_date: "2027-01-15T03:15:00+00:00",
    end_date: "2027-01-17T12:15:00+00:00",
    location: "Lumbini World School, Tillottama-13, Madhawaliya, Butwal, Lumbini Province 32903, Nepal",
    created_at: "2026-11-25T08:39:41+00:00",
  },
];

const ALL_EVENT_LD: EventLd[] = [
  ...EVENT_ROWS.map((row) => eventPageJsonLd(row)),
  ...ALL_FESTIVALS.filter(isFestivalIndexable).map((f) => festivalEventJsonLd(f)),
];

describe("Event JSON-LD fields Search Console asks for", () => {
  it("covers every event that has a page of its own", () => {
    expect(EVENT_ROWS.map((r) => r.slug).sort()).toEqual(Object.keys(EVENT_SHARE_BANNERS).sort());
    expect(Object.keys(EVENT_FACTS).sort()).toEqual(Object.keys(EVENT_SHARE_BANNERS).sort());
  });

  it("has an absolute image, a postal address and a dated offer", () => {
    expect(ALL_EVENT_LD.length).toBeGreaterThan(EVENT_ROWS.length);
    for (const ld of ALL_EVENT_LD) {
      expect(ld["@type"], ld.url).toBe("Event");
      expect(ld.image?.length, ld.url).toBeGreaterThan(0);
      for (const src of ld.image!) expect(src, ld.url).toMatch(/^https:\/\//);
      expect(ld.location?.address?.["@type"], ld.url).toBe("PostalAddress");
      expect(ld.location?.address?.addressCountry, ld.url).toBe("NP");
      if (ld.offers) {
        // ISO 8601 date-time with a UTC offset.
        expect(ld.offers.validFrom, ld.url).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/);
      }
    }
  });

  it("opens each offer before the event starts", () => {
    for (const row of EVENT_ROWS) {
      const ld = eventPageJsonLd(row) as EventLd;
      expect(new Date(ld.offers!.validFrom!).getTime(), row.slug).toBeLessThan(new Date(row.start_date).getTime());
    }
  });

  it("points the CyberUtsav offer at the partner's registration form", () => {
    const ld = eventPageJsonLd(EVENT_ROWS[2]) as EventLd;
    expect(ld.offers?.url).toBe("https://registration.cyberutsav.com/butwal");
  });

  it("gives CyberUtsav Lumbini the Lumbini World School address", () => {
    expect(eventPageJsonLd(EVENT_ROWS[2]).location).toEqual({
      "@type": "Place",
      name: EVENT_ROWS[2].location,
      address: {
        "@type": "PostalAddress",
        streetAddress: "Tillottama-13, Madhawaliya",
        addressLocality: "Butwal",
        addressRegion: "Lumbini Province",
        postalCode: "32903",
        addressCountry: "NP",
      },
    });
  });

  it("does not date an offer from a row backfilled after the event, or invent an address", () => {
    const ld = eventPageJsonLd({
      slug: "some-past-meetup",
      title: "Some Past Meetup",
      start_date: "2025-03-01T06:00:00+00:00",
      location: "Pokhara",
      created_at: "2026-01-01T00:00:00+00:00",
    }) as EventLd;
    expect(ld.offers?.validFrom).toBeUndefined();
    expect(ld.location?.address).toBeUndefined();
    expect(ld.image).toEqual([SITE_OG_IMAGE.url]);
  });
});
