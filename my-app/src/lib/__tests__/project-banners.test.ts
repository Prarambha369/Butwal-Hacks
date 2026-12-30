import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { isAppPath, staticRedirectsFile } from "../static-site";
import { buildNonceCsp, buildStaticCsp } from "../csp";

const BANNER_DIR = join(process.cwd(), "public", "images", "projects");

const EXPECTED_BANNERS = [
  "agri-connect.webp",
  "bookthrift.webp",
  "civic-sewa.webp",
  "codementor.webp",
  "dopabreak.webp",
  "healthlabcare.webp",
  "micro-notify.webp",
  "pet-care.webp",
  "resq-nepal.webp",
  "re-x.webp",
  "sanket.webp",
  "swasthya-sathi.webp",
  "tour-nepal.webp",
  "we-safe.webp",
  "whereshouldigotoday.webp",
  "yatranepal.webp",
].sort();

function redirectPattern(source: string): RegExp {
  return new RegExp(
    `^${source.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\\\*|\*/g, ".*").replace(/:[a-z]+/gi, "[^/]+")}$`,
  );
}

describe("project banners", () => {
  const files = readdirSync(BANNER_DIR).filter((name) => name.endsWith(".webp")).sort();

  it("ships all 16 HackDay banner images in public/images/projects", () => {
    expect(files).toEqual(EXPECTED_BANNERS);
    for (const file of files) expect(statSync(join(BANNER_DIR, file)).size).toBeGreaterThan(0);
  });

  it("is served from the static site, not the app, and caught by no _redirects rule", () => {
    const sources = staticRedirectsFile()
      .split("\n")
      .filter((l) => l.trim() && !l.startsWith("#"))
      .map((l) => l.split(/\s+/)[0]);
    for (const file of files) {
      const path = `/images/projects/${file}`;
      expect(isAppPath(path), path).toBe(false);
      for (const source of sources) {
        expect(redirectPattern(source).test(path), `${source} matches ${path}`).toBe(false);
      }
    }
  });

  it("allows the www banner host under /images/projects in next/image", async () => {
    const config = (await import("../../../next.config")).default;
    expect(config.images?.remotePatterns).toContainEqual({
      protocol: "https",
      hostname: "www.butwalhacks.com",
      pathname: "/images/projects/**",
    });
  });

  it("serves banners under img-src 'self' on both the app and static www hosts", () => {
    for (const csp of [buildStaticCsp(false), buildNonceCsp("nonce")]) {
      const imgSrc = csp.split("; ").find((directive) => directive.startsWith("img-src "));
      expect(imgSrc).toBeDefined();
      expect(imgSrc).toContain("'self'");
    }
  });
});
