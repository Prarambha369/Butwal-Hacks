import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { partnerLogoFor } from "@/lib/partner-logos";
import {
  PARTNER_PROFILES,
  getPartnerProfile,
  partnerProfileFor,
  partnerProfileForHref,
  partnersForEvent,
} from "@/lib/partner-profiles";
import { events } from "@/lib/content";

describe("PARTNER_PROFILES", () => {
  it("has unique, URL-safe slugs", () => {
    const slugs = PARTNER_PROFILES.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("gives every page a unique meta description of a sensible length", () => {
    const descs = PARTNER_PROFILES.map((p) => p.metaDescription);
    expect(new Set(descs).size).toBe(descs.length);
    for (const d of descs) expect(d.length).toBeLessThanOrEqual(165);
  });

  it("has a logo file on disk for every partner", () => {
    for (const p of PARTNER_PROFILES) {
      const logo = p.logo ?? partnerLogoFor(p.url);
      expect(logo, p.slug).not.toBeNull();
      expect(existsSync(join(process.cwd(), "public", logo!.light)), logo!.light).toBe(true);
    }
  });

  it("links events only to event pages we know about", () => {
    const known = new Set(events.map((e) => e.slug));
    for (const p of PARTNER_PROFILES)
      for (const c of p.contributions) if (c.eventSlug) expect(known.has(c.eventSlug), `${p.slug} → ${c.eventSlug}`).toBe(true);
  });

  it("uses https outbound links", () => {
    for (const p of PARTNER_PROFILES) if (p.url) expect(p.url).toMatch(/^https:\/\//);
  });

  it("never renders TODO text", () => {
    for (const p of PARTNER_PROFILES) {
      const visible = [p.summary, p.about ?? "", p.whyItMatters, ...p.contributions.map((c) => c.detail)].join(" ");
      expect(visible, p.slug).not.toMatch(/TODO/i);
    }
  });

  it("describes the police as a collaborator, not a sponsor", () => {
    const police = getPartnerProfile("lumbini-province-police")!;
    expect(police.relationship).toBe("collaborator");
    expect(police.types).not.toContain("funding");
    expect(police.summary).toMatch(/core organising team/);
    expect(`${police.summary} ${police.metaDescription}`).not.toMatch(/sponsored|funded|supports Butwal/i);
  });
});

describe("partnerProfileForHref", () => {
  it("matches partners-table links on hostname, including aliases", () => {
    expect(partnerProfileForHref("https://www.mlh.io/seasons")?.slug).toBe("major-league-hacking");
    expect(partnerProfileForHref("https://the.hackfoundation.org/")?.slug).toBe("hack-foundation");
    expect(partnerProfileForHref("https://example.com/")).toBeNull();
    expect(partnerProfileForHref(null)).toBeNull();
  });
});

describe("partnersForEvent", () => {
  it("lists every HackDay sponsor in tier order", () => {
    const hackday = partnersForEvent("hackday-butwal");
    expect(hackday).toHaveLength(20);
    expect(hackday[0].tier).toBe("main");
    expect(hackday.at(-1)?.profile.slug).toBe("elevenlabs");
    expect(hackday.at(-1)?.tier).toBe("prize");
    expect(hackday.map((s) => s.profile.slug)).toContain("google-gemini");
  });

  it("credits Hack Foundation for Daydream Butwal", () => {
    expect(partnersForEvent("daydream-butwal").map((s) => s.profile.slug)).toEqual(["hack-foundation"]);
  });
});

describe("partnerProfileFor", () => {
  it("falls back to the name for rows without a website", () => {
    expect(partnerProfileFor({ name: "Al-Habibi", href: null })?.slug).toBe("al-habibi");
    expect(partnerProfileFor({ name: " elevenlabs ", href: null })?.slug).toBe("elevenlabs");
    expect(partnerProfileFor({ name: "Unknown Co", href: null })).toBeNull();
  });
});

describe("migration 152 (HackDay sponsors on the strip)", () => {
  const sql = readFileSync(join(process.cwd(), "..", "supabase/migrations/152_partners_hackday_sponsors.sql"), "utf8");
  const rows = [...sql.matchAll(/\('([^']+)',\s*'([^']+)',\s*(NULL|'[^']+'),\s*(\d+)\)/g)];

  it("inserts the 15 HackDay sponsors plus ElevenLabs, idempotently, after the existing partners", () => {
    expect(rows).toHaveLength(16);
    expect(sql).toMatch(/WHERE NOT EXISTS/);
    for (const r of rows) expect(Number(r[4])).toBeGreaterThanOrEqual(1000);
  });

  // Migration 153 later moves some rows to official SVGs.
  const sql153 = readFileSync(join(process.cwd(), "..", "supabase/migrations/153_partners_vector_logos.sql"), "utf8");
  const moved = new Map([...sql153.matchAll(/SET logo_url = '([^']+)'\s+WHERE logo_url = '([^']+)'/g)].map((m) => [m[2], m[1]]));

  it("maps every row to a profile page and a committed logo", () => {
    expect(moved.size).toBe(3);
    for (const [, name, original, href] of rows) {
      const logo = moved.get(original) ?? original;
      const profile = partnerProfileFor({ name, href: href === "NULL" ? null : href.slice(1, -1) });
      expect(profile, name).not.toBeNull();
      expect(profile!.host, name).toBeUndefined();
      expect(existsSync(join(process.cwd(), "public", logo)), logo).toBe(true);
      expect(profile!.logo?.light, name).toBe(logo);
    }
  });
});

describe("partner logo files", () => {
  const svgs = PARTNER_PROFILES.flatMap((p) => {
    const logo = p.logo ?? partnerLogoFor(p.url);
    return [logo?.light, logo?.dark].filter((f): f is string => Boolean(f?.endsWith(".svg")));
  });

  it("uses official vectors for the partners that publish them", () => {
    for (const slug of ["google-gemini", "elevenlabs", "notion", "gdg-kathmandu", "major-league-hacking", "github-education", "hack-foundation", "jukebox"]) {
      const p = getPartnerProfile(slug)!;
      expect((p.logo ?? partnerLogoFor(p.url))!.light, slug).toMatch(/\.svg$/);
    }
  });

  it("serves sanitised SVGs: no scripts, handlers, external refs or embedded rasters", () => {
    for (const file of new Set(svgs)) {
      const svg = readFileSync(join(process.cwd(), "public", file), "utf8");
      expect(svg, file).not.toMatch(/<script|<image|<foreignObject|\son[a-z]+=|(?:xlink:)?href=["'](?:https?:|data:)/i);
      expect(svg, file).toMatch(/viewBox=/);
    }
  });
});
