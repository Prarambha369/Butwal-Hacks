import { isAppPath } from "@/lib/static-site";
import { EXTERNAL_REGISTRATION_URLS } from "@/lib/external-registration";

/**
 * The one-off promo card for CyberUtsav Lumbini registration. Client-only:
 * the decision needs localStorage, so nothing is in the static HTML and the
 * card adds nothing to SSR or SEO.
 *
 * Event data (events row `cyberutsav-lumbini`): 15–17 January 2027, Lumbini World School, Butwal.
 * There is no registration-deadline column, so the card expires when the
 * event starts. If registration closes earlier, move PROMO_EXPIRES_AT.
 */
export const PROMO_EVENT_SLUG = "cyberutsav-lumbini";
export const PROMO_REGISTER_URL = EXTERNAL_REGISTRATION_URLS[PROMO_EVENT_SLUG];
export const PROMO_GUIDE_VIDEO_URL = "https://www.instagram.com/p/DfZ2WCYjgnA/";
export const PROMO_EVENT_PATH = `/events/${PROMO_EVENT_SLUG}`;
export const PROMO_CONTEXT_LINE = "15–17 January 2027 · Lumbini World School, Butwal";

/** Event start (09:00 NPT). The card is never shown at or after this instant. */
export const PROMO_EXPIRES_AT = new Date("2027-01-15T09:00:00+05:45");

/** Delay after load (and after the cookie banner is answered) before showing. */
export const PROMO_DELAY_MS = 4000;

/** Set to "dismissed" or "clicked"; either one means never show again. */
export const PROMO_STORAGE_KEY = "bh:promo:cyberutsav-lumbini-2027";

/** Routes where the card would be noise: the event itself and legal text. */
const EXCLUDED_PREFIXES = [PROMO_EVENT_PATH, "/policies", "/legal", "/cookie-policy", "/privacy", "/terms"];

const BOT_UA = /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|embedly|lighthouse|headlesschrome/i;

/** Minimal Storage surface so tests can pass a fake (or one that throws). */
export type PromoStorage = Pick<Storage, "getItem">;

export interface PromoContext {
  pathname: string;
  hostname?: string;
  userAgent?: string;
  now: Date;
  storage: PromoStorage | null;
}

export function isExcludedPromoPath(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (isAppPath(path)) return true;
  return EXCLUDED_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`));
}

/** Whether the promo card may be shown. Any storage error means "no". */
export function shouldShowPromo(ctx: PromoContext): boolean {
  if (ctx.now.getTime() >= PROMO_EXPIRES_AT.getTime()) return false;
  if (ctx.userAgent && BOT_UA.test(ctx.userAgent)) return false;
  // The event's own microsite already is the promo.
  if (ctx.hostname?.startsWith("cyberutsavlumbini.")) return false;
  if (isExcludedPromoPath(ctx.pathname)) return false;
  if (!ctx.storage) return false;
  try {
    return ctx.storage.getItem(PROMO_STORAGE_KEY) === null;
  } catch {
    return false;
  }
}
