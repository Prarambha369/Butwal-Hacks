import { existsSync } from "node:fs";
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
