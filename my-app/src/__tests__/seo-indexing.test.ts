import { describe, expect, it } from "vitest";
import { isAppPath } from "@/lib/static-site";
import { blogPostingJsonLd, breadcrumbListJsonLd } from "@/lib/schema";
import { SITE_URL } from "@/lib/constants";

// The 2026-11-29 audit: /calendar, /teams, /transparency and every /p/<id>
// were in sitemap.xml while serving the noindex maintenance page with the
// home page as canonical.
describe("sitemap lists no app paths", () => {
  it("drops every URL the static site does not serve as content", async () => {
    const sitemap = await import("../app/sitemap");
    const entries = await sitemap.default();
    expect(entries.length).toBeGreaterThan(0);
    const offenders = entries.map((e) => new URL(e.url).pathname).filter(isAppPath);
    expect(offenders).toEqual([]);
  });
});

describe("canonical defaults", () => {
  it("the root layout sets no site-wide canonical for pages to inherit", async () => {
    // ponytail: source scan; the layout cannot be imported under Vitest
    // (next/font). A canonical here is inherited by every page without its own.
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const src = readFileSync(join(process.cwd(), "src/app/layout.tsx"), "utf8");
    expect(src).not.toMatch(/canonical\s*:/);
  });

  it("the maintenance page opts out of a canonical", async () => {
    const { metadata } = await import("../app/(main)/maintenance/page");
    expect(metadata.alternates?.canonical).toBeNull();
    expect(metadata.robots).toMatchObject({ index: false });
  });
});

describe("breadcrumbListJsonLd", () => {
  it("prepends Home and numbers absolute items", () => {
    const ld = breadcrumbListJsonLd([
      { name: "Festivals", path: "/festivals" },
      { name: "Dashain", path: "/festivals/dashain" },
    ]);
    expect(ld["@type"]).toBe("BreadcrumbList");
    expect(ld.itemListElement).toEqual([
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Festivals", item: `${SITE_URL}/festivals` },
      { "@type": "ListItem", position: 3, name: "Dashain", item: `${SITE_URL}/festivals/dashain` },
    ]);
  });
});

describe("blogPostingJsonLd author", () => {
  const base = { title: "T", url: `${SITE_URL}/blog/t`, datePublished: "2026-01-01" };

  it("credits a recorded author as a Person", () => {
    expect(blogPostingJsonLd({ ...base, authorName: " Sita Sharma " }).author).toEqual({
      "@type": "Person",
      name: "Sita Sharma",
    });
  });

  it("falls back to the organisation when no author is recorded", () => {
    expect(blogPostingJsonLd({ ...base, authorName: null }).author).toEqual({
      "@id": `${SITE_URL}/#organization`,
    });
  });
});
