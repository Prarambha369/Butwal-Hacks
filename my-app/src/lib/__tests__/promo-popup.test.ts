import { describe, expect, it } from "vitest";
import {
  PROMO_EXPIRES_AT,
  PROMO_REGISTER_URL,
  PROMO_STORAGE_KEY,
  isExcludedPromoPath,
  shouldShowPromo,
  type PromoStorage,
} from "@/lib/promo-popup";

const BEFORE = new Date("2026-12-01T10:00:00+05:45");
const store = (data: Record<string, string> = {}): PromoStorage => ({
  getItem: (k: string) => (Object.hasOwn(data, k) ? data[k] : null),
});
const base = { pathname: "/", hostname: "www.butwalhacks.com", userAgent: "Mozilla/5.0", now: BEFORE };

describe("shouldShowPromo", () => {
  it("shows on a first visit", () => {
    expect(shouldShowPromo({ ...base, storage: store() })).toBe(true);
    expect(shouldShowPromo({ ...base, pathname: "/events", storage: store() })).toBe(true);
  });

  it("hides once dismissed or clicked", () => {
    expect(shouldShowPromo({ ...base, storage: store({ [PROMO_STORAGE_KEY]: "dismissed" }) })).toBe(false);
    expect(shouldShowPromo({ ...base, storage: store({ [PROMO_STORAGE_KEY]: "clicked" }) })).toBe(false);
  });

  it("hides at and after the expiry", () => {
    expect(shouldShowPromo({ ...base, now: PROMO_EXPIRES_AT, storage: store() })).toBe(false);
    expect(shouldShowPromo({ ...base, now: new Date("2027-02-01"), storage: store() })).toBe(false);
    expect(shouldShowPromo({ ...base, now: new Date(PROMO_EXPIRES_AT.getTime() - 1), storage: store() })).toBe(true);
  });

  it("renders nothing when storage is missing or throws", () => {
    expect(shouldShowPromo({ ...base, storage: null })).toBe(false);
    const throwing: PromoStorage = {
      getItem: () => {
        throw new Error("SecurityError");
      },
    };
    expect(shouldShowPromo({ ...base, storage: throwing })).toBe(false);
  });

  it("hides from bots", () => {
    const ua = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
    expect(shouldShowPromo({ ...base, userAgent: ua, storage: store() })).toBe(false);
  });

  it("hides on the event's own microsite", () => {
    expect(shouldShowPromo({ ...base, hostname: "cyberutsavlumbini.butwalhacks.com", storage: store() })).toBe(false);
  });
});

describe("isExcludedPromoPath", () => {
  it.each([
    "/events/cyberutsav-lumbini",
    "/events/cyberutsav-lumbini/",
    "/policies",
    "/policies/code-of-conduct",
    "/legal/privacy",
    "/cookie-policy",
    "/dashboard",
  ])("excludes %s", (p) => {
    expect(isExcludedPromoPath(p)).toBe(true);
  });

  it.each(["/", "/events", "/events/hackday-butwal", "/blog"])("allows %s", (p) => {
    expect(isExcludedPromoPath(p)).toBe(false);
  });
});

it("reuses the event page's registration link", () => {
  expect(PROMO_REGISTER_URL).toBe("https://registration.cyberutsav.com/butwal");
});
