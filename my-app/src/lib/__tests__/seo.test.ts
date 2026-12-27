import { describe, it, expect } from "vitest";
import { buildPageMetadata, fullPageTitle, SITE_OG_IMAGE, TITLE_SUFFIX } from "../seo";
import { APP_URL, SITE_URL } from "@/lib/constants";

type OpenGraphShape = {
  images?: unknown;
  siteName?: string;
  locale?: string;
  url?: string;
};
type TwitterShape = { card?: string; images?: string[] };

const base = {
  title: "Event Gallery",
  description: "Photos from Butwal Hacks hackathons.",
  path: "/gallery",
};

describe("buildPageMetadata", () => {
  it("falls back to the site share card and keeps the default robots when no image is supplied", () => {
    const meta = buildPageMetadata(base);
    const og = meta.openGraph as OpenGraphShape | null | undefined;
    const twitter = meta.twitter as TwitterShape | null | undefined;

    expect(og?.images).toEqual([{ ...SITE_OG_IMAGE }]);
    expect(SITE_OG_IMAGE.url).toBe(`${SITE_URL}/og-image-hoodie.png`);
    expect(SITE_OG_IMAGE).toMatchObject({ width: 1200, height: 630, type: "image/png" });
    expect(twitter?.images).toEqual([SITE_OG_IMAGE.url]);
    expect(twitter?.card).toBe("summary_large_image");
    expect(meta.robots).toMatchObject({ index: true, follow: true });
  });

  it("emits the image on both openGraph and twitter when supplied", () => {
    const meta = buildPageMetadata({
      ...base,
      image: {
        url: "https://res.cloudinary.com/demo/image/upload/card.jpg",
        alt: "Hack 2026 — Photo",
        width: 1200,
        height: 630,
      },
    });
    const og = meta.openGraph as OpenGraphShape | null | undefined;
    const twitter = meta.twitter as TwitterShape | null | undefined;

    expect(og?.images).toEqual([
      {
        url: "https://res.cloudinary.com/demo/image/upload/card.jpg",
        alt: "Hack 2026 — Photo",
        width: 1200,
        height: 630,
      },
    ]);
    expect(twitter?.images).toEqual([
      "https://res.cloudinary.com/demo/image/upload/card.jpg",
    ]);
    expect(twitter?.card).toBe("summary_large_image");
    // The whole openGraph object is re-emitted, so the shared-card fields
    // survive Next's shallow replace.
    expect(og?.siteName).toBe("Butwal Hacks");
    expect(og?.locale).toBe("en_US");
  });

  it("points a page the app owns at the app, not at the www address that redirects there", () => {
    const canonical = (path: string) => buildPageMetadata({ ...base, path }).alternates?.canonical;
    expect(canonical("/teams")).toBe(`${APP_URL}/teams`);
    expect(canonical("/projects/42")).toBe(`${APP_URL}/projects/42`);
    expect(canonical("/projects")).toBe(`${SITE_URL}/projects`);
    expect(canonical("/")).toBe(SITE_URL);
  });

  it("honours a robots override", () => {
    const meta = buildPageMetadata({
      ...base,
      robots: { index: false, follow: true },
    });
    expect(meta.robots).toEqual({ index: false, follow: true });
  });
});

describe("buildPageMetadata titles", () => {
  it("leaves a plain title for the layout template and brands the share cards", () => {
    const meta = buildPageMetadata({ ...base, title: "Hackathon Photo Gallery" });
    expect(meta.title).toBe("Hackathon Photo Gallery");
    expect((meta.openGraph as { title?: string }).title).toBe(`Hackathon Photo Gallery${TITLE_SUFFIX}`);
    expect((meta.twitter as { title?: string }).title).toBe(`Hackathon Photo Gallery${TITLE_SUFFIX}`);
  });

  it("emits a title that already names the brand as absolute, so it is not branded twice", () => {
    const meta = buildPageMetadata({ ...base, title: "How GitHub Education supported Butwal Hacks" });
    expect(meta.title).toEqual({ absolute: "How GitHub Education supported Butwal Hacks" });
    expect(fullPageTitle("How GitHub Education supported Butwal Hacks")).toBe("How GitHub Education supported Butwal Hacks");
  });
});
