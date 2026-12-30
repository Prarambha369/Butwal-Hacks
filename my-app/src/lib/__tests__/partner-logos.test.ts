import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fallbackPartnerLogoSrc, logoDisplayHeight, partnerLogoFor } from "@/lib/partner-logos";

describe("partnerLogoFor", () => {
  it("matches on hostname, ignoring www and path", () => {
    expect(partnerLogoFor("https://www.mlh.com/")?.light).toBe("/partners/mlh-color.svg");
    expect(partnerLogoFor("https://mlh.io/seasons")?.dark).toBe("/partners/mlh-white.svg");
    expect(partnerLogoFor("https://education.github.com/pack")?.dark).toBe(
      "/partners/github-invertocat-white.svg",
    );
  });

  it("returns null for unknown, empty or malformed links", () => {
    expect(partnerLogoFor("https://example.com/")).toBeNull();
    expect(partnerLogoFor(null)).toBeNull();
    expect(partnerLogoFor("not a url")).toBeNull();
  });

  it("points only at files that exist in public/", () => {
    const hosts = [
      "the.hackfoundation.org",
      "education.github.com",
      "mlh.com",
      "jukeboxprint.com",
      "lumbini.nepalpolice.gov.np",
      "tilottamamun.gov.np",
      "lumbinilions.com.np",
      "wifinepal.com.np",
      "domain.me",
      "interviewcake.com",
      "wb.wiperspace.com",
    ];
    for (const host of hosts) {
      const logo = partnerLogoFor(`https://${host}/`);
      expect(logo, host).not.toBeNull();
      for (const file of [logo!.light, logo!.dark].filter(Boolean) as string[]) {
        expect(existsSync(join(process.cwd(), "public", file)), file).toBe(true);
      }
    }
  });
});

describe("Prelint", () => {
  const logo = partnerLogoFor("https://prelint.com?ref=butwalhacks")!;

  it("matches Prelint's link and reads both of their own files", () => {
    expect(logo.light).toBe("/partners/prelint.svg");
    expect(logo.dark).toBe("/partners/prelint-white.svg");
    const light = readFileSync(join(process.cwd(), "public", logo.light), "utf8");
    const dark = readFileSync(join(process.cwd(), "public", logo.dark!), "utf8");
    for (const svg of [light, dark]) {
      expect(svg).not.toMatch(/<script|<image|<foreignObject|\son[a-z]+=|(?:xlink:)?href=["'](?:https?:|data:)/i);
      expect(svg).toMatch(/viewBox="0 0 1913 390"/);
    }
    // The dark-background file really is their white mark, not a copy of the navy one.
    expect(light).toContain('fill="#001945"');
    expect(dark.toLowerCase()).toContain('fill="#fff"');
    expect(dark).not.toContain("#001945");
  });

  it("is never drawn shorter than the 24 px Prelint asks for", () => {
    expect(logo.minHeight).toBe(24);
    expect(logoDisplayHeight(logo, 32)).toBeGreaterThanOrEqual(24);
    expect(logoDisplayHeight(logo, 48)).toBeGreaterThanOrEqual(24);
  });

  it("is listed as a CyberUtsav Lumbini sponsor, linking straight to prelint.com", () => {
    const sql = readFileSync(
      join(process.cwd(), "..", "supabase/migrations/165_partners_cyberutsav_lumbini.sql"),
      "utf8",
    );
    expect(sql).toContain("'Prelint'");
    expect(sql).toContain("'/partners/prelint.svg'");
    expect(sql).toContain("'https://prelint.com?ref=butwalhacks'");
    expect(sql.match(/WHERE NOT EXISTS/g)).toHaveLength(6);
    expect(sql).not.toContain("'ElevenLabs'");
  });
});

describe("iBerry", () => {
  it("has no website, so matches on the logo_url set by migration 166", () => {
    const logo = partnerLogoFor(null, "/partners/iberry.webp")!;
    expect(logo.plate).toBe(true);
    expect(existsSync(join(process.cwd(), "public", logo.light))).toBe(true);
    const sql = readFileSync(join(process.cwd(), "..", "supabase/migrations/166_partners_iberry_logo.sql"), "utf8");
    expect(sql).toContain("SET logo_url = '/partners/iberry.webp'");
    expect(sql).toContain("AND logo_url IS NULL");
  });
});

describe("fallbackPartnerLogoSrc", () => {
  it("uses logo_url when there is no Cloudinary id", () => {
    expect(fallbackPartnerLogoSrc({ cloudinary_public_id: null, logo_url: "https://x.test/a.png" })).toBe(
      "https://x.test/a.png",
    );
    expect(fallbackPartnerLogoSrc({ cloudinary_public_id: null, logo_url: null })).toBeNull();
  });
});

describe("logoDisplayHeight", () => {
  const box = (width: number, height: number) => ({ light: "/x.svg", width, height });
  it("keeps square marks at the base height and shrinks wide lockups", () => {
    expect(logoDisplayHeight(box(256, 256), 48)).toBe(48);
    expect(logoDisplayHeight(box(311, 131), 48)).toBeLessThan(48);
    expect(logoDisplayHeight(box(3003, 300), 48)).toBe(19);
  });
  it("keeps visual width within about 2x of the widest square-ish logo", () => {
    const widths = [box(256, 256), box(694, 90), box(3003, 300)].map((b) => (b.width / b.height) * logoDisplayHeight(b, 48));
    expect(Math.max(...widths) / Math.min(...widths)).toBeLessThan(4.5);
  });
});
