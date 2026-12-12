/**
 * Event JSON-LD for an /events/<slug> page, assembled from the events row plus
 * the facts the row has no column for.
 *
 * `events.location` is one free-text field and there is no "registration
 * opened" column, so the postal address and the offer's validFrom live here,
 * keyed by slug like lib/event-share-banners.ts. Each value has a source; a
 * field with no source (a street for Arambha Resort, a venue that is still to
 * be announced) is left out rather than guessed.
 */
import {
  absoluteBannerUrl,
  resolveEventBanner,
} from "@/lib/event-share-banners";
import { isOnlineLocation } from "@/lib/event-status";
import { externalRegistrationUrl } from "@/lib/external-registration";
import { SITE_URL } from "@/lib/constants";
import { eventJsonLd, type EventSchemaInput } from "@/lib/schema";
import { SITE_OG_IMAGE } from "@/lib/seo";

interface EventFacts {
  address: NonNullable<EventSchemaInput["locationAddress"]>;
  /** When registration opened, ISO 8601 in Nepal time (+05:45). */
  registrationOpened: string;
}

const LUMBINI = { addressRegion: "Lumbini Province", addressCountry: "NP" } as const;

export const EVENT_FACTS: Readonly<Record<string, EventFacts>> = {
  "hackday-butwal": {
    // Venue as recorded on the events row: Lumbini World School.
    address: {
      streetAddress: "Tillottama-13, Madhawaliya",
      addressLocality: "Butwal",
      postalCode: "32903",
      ...LUMBINI,
    },
    // The day hackday.butwalhacks.com, which carried the sign-up, went up.
    registrationOpened: "2025-11-09T00:00:00+05:45",
  },
  "daydream-butwal": {
    // Arambha Resort. No street address on record.
    address: { addressLocality: "Butwal", ...LUMBINI },
    // The day the RSVP form on daydream.butwalhacks.com went live.
    registrationOpened: "2025-08-11T00:00:00+05:45",
  },
  "cyberutsav-lumbini": {
    // Venue to be announced; the city is confirmed.
    address: { addressLocality: "Butwal", ...LUMBINI },
    // The day the event site switched from pre-registration to registration.
    registrationOpened: "2026-11-23T00:00:00+05:45",
  },
};

export interface EventPageRow {
  slug: string;
  title: string;
  description?: string | null;
  start_date: string;
  end_date?: string | null;
  location?: string | null;
  banner_url?: string | null;
  created_at?: string | null;
}

export function eventPageJsonLd(event: EventPageRow) {
  const facts = Object.hasOwn(EVENT_FACTS, event.slug) ? EVENT_FACTS[event.slug] : null;
  const url = `${SITE_URL}/events/${event.slug}`;
  const banner = resolveEventBanner(event.slug, event.banner_url);
  // An event listed here before it starts was open for sign-up from the day it
  // was listed. A row backfilled after the event says nothing about that.
  const listedBeforeStart =
    event.created_at && new Date(event.created_at) < new Date(event.start_date)
      ? event.created_at
      : null;

  return eventJsonLd({
    title: event.title,
    description: event.description,
    startDate: event.start_date,
    endDate: event.end_date,
    url,
    // Same fallback as the page's og:image: the site share card.
    image: banner ? absoluteBannerUrl(banner) : SITE_OG_IMAGE.url,
    locationName: event.location,
    locationAddress: facts?.address,
    attendanceMode: isOnlineLocation(event.location)
      ? "OnlineEventAttendanceMode"
      : "OfflineEventAttendanceMode",
    // DB events are free by default (no registration fee, PRODUCT.md), so the
    // offer is priced explicitly rather than left for Google to infer.
    price: "0",
    priceCurrency: "NPR",
    offerUrl: externalRegistrationUrl(event.slug),
    offerValidFrom: facts?.registrationOpened ?? listedBeforeStart,
  });
}
