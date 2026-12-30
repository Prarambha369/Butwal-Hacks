/**
 * Local, official partner logos (my-app/public/partners/, sources in its
 * README). The partners table is still the source of truth for who is listed,
 * in what order, and where each one links; this registry only says which
 * logo file to draw for a row.
 *
 * Rows are matched on the hostname of `href` (or, with no website, on a local
 * `logo_url`), not on `name`, so renaming a partner (or fixing a typo in it)
 * never drops its logo. A partner with no
 * entry here falls back to its Cloudinary or legacy `logo_url` logo.
 */

export interface PartnerLogo {
  /** Shown in light mode, and in dark mode too when `dark` is absent. */
  light: string;
  /** Brand-supplied variant for dark backgrounds. */
  dark?: string;
  /** Intrinsic size, used for the width/height attributes (no layout shift). */
  width: number;
  height: number;
  /** The logo spells the name itself, so the visible name label is dropped. */
  wordmark?: boolean;
  /**
   * Smallest height in px the brand allows the mark to be drawn at; the
   * shrink rule in logoDisplayHeight never goes below it. Prelint's rules, for
   * example, ask for at least 24 px.
   */
  minHeight?: number;
  /**
   * Full-colour raster emblem whose dark outlines vanish on a dark surface:
   * it sits on a light plate in dark mode (`.bh-partner-logo-plate`).
   */
  plate?: boolean;
}

const LOGOS: Record<string, PartnerLogo> = {
  "the.hackfoundation.org": { light: "/partners/hack-club.svg", width: 256, height: 256 },
  "education.github.com": {
    light: "/partners/github-invertocat-black.svg",
    dark: "/partners/github-invertocat-white.svg",
    width: 98,
    height: 96,
  },
  "mlh.com": {
    light: "/partners/mlh-color.svg",
    dark: "/partners/mlh-white.svg",
    width: 311,
    height: 131,
    wordmark: true,
  },
  "jukeboxprint.com": { light: "/partners/jukebox.svg", width: 144, height: 36, wordmark: true },
  "lumbini.nepalpolice.gov.np": {
    light: "/partners/lumbini-province-police.webp",
    width: 105,
    height: 99,
    plate: true,
  },
  "tilottamamun.gov.np": {
    light: "/partners/tilottama-municipality.webp",
    width: 101,
    height: 100,
    plate: true,
  },
  "lumbinilions.com.np": { light: "/partners/lumbini-lions.webp", width: 128, height: 128, plate: true },
  // Prelint's own brand files. Their default size for a wordmark this wide is
  // below the 24 px minimum their rules ask for, so it is never drawn smaller.
  "prelint.com": {
    light: "/partners/prelint.svg",
    dark: "/partners/prelint-white.svg",
    width: 1913,
    height: 390,
    wordmark: true,
    minHeight: 24,
  },
  "wifinepal.com.np": { light: "/partners/wifi-nepal.webp", width: 640, height: 193, wordmark: true },
  "domain.me": { light: "/partners/dot-me.webp", width: 400, height: 400, wordmark: true },
  "interviewcake.com": {
    light: "/partners/interview-cake.svg",
    dark: "/partners/interview-cake-white.svg",
    width: 525,
    height: 90,
    wordmark: true,
  },
  // Black bars on a white background: light plate in dark mode.
  "wb.wiperspace.com": { light: "/partners/wblab.webp", width: 112, height: 144, plate: true },
  // No website, so keyed by the row's logo_url. White background: plate.
  "/partners/iberry.webp": { light: "/partners/iberry.webp", width: 172, height: 73, plate: true },
};

/**
 * Display height for a logo in a slot whose square logos are `base` px tall,
 * so logos look the same size side by side: a wide wordmark at full height
 * would dwarf a square mark, so wider shapes get proportionally less height.
 * Never below the brand's own minimum (`minHeight`), when it sets one.
 */
export function logoDisplayHeight(logo: PartnerLogo, base: number): number {
  // Height falls with the square root of the aspect ratio, so logo area stays
  // roughly constant: square marks get `base`, a 10:1 lockup about 40% of it.
  const ratio = logo.width / logo.height;
  return Math.max(logo.minHeight ?? 0, Math.round(base * Math.min(1, Math.sqrt(1.6 / ratio))));
}

/** mlh.io and mlh.com are the same organisation. */
const ALIASES: Record<string, string> = { "mlh.io": "mlh.com" };

/** Normalised hostname of a partner link (no www, aliases resolved), or null. */
export function partnerHost(href: string | null | undefined): string | null {
  if (!href) return null;
  let host: string;
  try {
    host = new URL(href).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
  return ALIASES[host] ?? host;
}

export function partnerLogoFor(
  href: string | null | undefined,
  logoUrl?: string | null,
): PartnerLogo | null {
  const key = partnerHost(href) ?? logoUrl;
  return key ? (LOGOS[key] ?? null) : null;
}

/**
 * Logo URL for a partner with no local entry: the maintainer-uploaded
 * Cloudinary asset, else the legacy `logo_url`. Null when neither is set.
 */
export function fallbackPartnerLogoSrc(partner: {
  cloudinary_public_id: string | null;
  logo_url: string | null;
}): string | null {
  const cloud = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  if (partner.cloudinary_public_id && cloud) {
    return `https://res.cloudinary.com/${cloud}/image/upload/f_auto,q_auto,c_limit,h_120/${encodeURIComponent(partner.cloudinary_public_id)}`;
  }
  return partner.logo_url;
}
