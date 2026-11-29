import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { partnerLogoFor } from "@/lib/partner-logos";
import {
  PARTNER_PROFILES,
  getPartnerProfile,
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
    expect(hackday).toHaveLength(19);
    expect(hackday[0].tier).toBe("main");
    expect(hackday.at(-1)?.tier).toBe("community");
    expect(hackday.map((s) => s.profile.slug)).toContain("google-gemini");
  });

  it("credits Hack Foundation for Daydream Butwal", () => {
    expect(partnersForEvent("daydream-butwal").map((s) => s.profile.slug)).toEqual(["hack-foundation"]);
  });
});
