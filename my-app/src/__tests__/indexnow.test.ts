import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import { isAppPath, staticRedirectsFile } from "@/lib/static-site";
import {
  INDEXNOW_KEY,
  KEY_LOCATION,
  SITE_HOST,
  MAX_URLS_PER_REQUEST,
  buildId,
  buildManifest,
  changedUrls,
  hashText,
  ownUrls,
  pageText,
  sitemapUrls,
  submit,
} from "../../scripts/indexnow.mjs";

const PUBLIC = join(process.cwd(), "public");

describe("IndexNow key file", () => {
  it("is a 32-hex-character key served as /<key>.txt from public/", () => {
    expect(INDEXNOW_KEY).toMatch(/^[0-9a-f]{32}$/);
    const file = join(PUBLIC, `${INDEXNOW_KEY}.txt`);
    expect(existsSync(file)).toBe(true);
    expect(readFileSync(file, "utf8").trim()).toBe(INDEXNOW_KEY);
    expect(KEY_LOCATION).toBe(`https://www.butwalhacks.com/${INDEXNOW_KEY}.txt`);
  });

  it("is not an app path and no _redirects rule matches it", () => {
    const keyPath = `/${INDEXNOW_KEY}.txt`;
    expect(isAppPath(keyPath)).toBe(false);
    const sources = staticRedirectsFile()
      .split("\n")
      .filter((l) => l.trim() && !l.startsWith("#"))
      .map((l) => l.split(/\s+/)[0]);
    for (const source of sources) {
      const pattern = new RegExp(
        `^${source.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\\\*|\*/g, ".*").replace(/:[a-z]+/gi, "[^/]+")}$`,
      );
      expect(pattern.test(keyPath), `${source} matches ${keyPath}`).toBe(false);
    }
  });
});

describe("pageText", () => {
  const page = (body: string, title = "Events") =>
    `<html><head><title>${title}</title><meta name="description" content="Hackathons in Butwal">` +
    `<script src="/_next/static/chunks/abc123.js"></script></head><body>${body}</body></html>`;

  it("ignores scripts, styles and markup so rebuilds with new chunk hashes hash the same", () => {
    const a = page(`<main><h1>Events</h1><p>Spring hack</p></main><script>self.__next_f.push([1,"a1"])</script>`);
    const b = page(`<main class="x"><h1>Events</h1>\n<p>Spring hack</p></main><script>self.__next_f.push([1,"b2"])</script><style>.x{}</style>`);
    expect(hashText(pageText(a))).toBe(hashText(pageText(b)));
  });

  it("changes when visible text, the title or the description changes", () => {
    const base = page("<p>Spring hack</p>");
    expect(pageText(base)).not.toBe(pageText(page("<p>Autumn hack</p>")));
    expect(pageText(base)).not.toBe(pageText(page("<p>Spring hack</p>", "Events 2027")));
    expect(pageText(base)).not.toBe(pageText(base.replace("Hackathons in Butwal", "Hackathons in Nepal")));
  });
});

describe("changedUrls", () => {
  const prev = { build: "a", pages: { "https://www.butwalhacks.com/": "1", "https://www.butwalhacks.com/about": "2", "https://www.butwalhacks.com/old": "3" } };
  const next = { build: "b", pages: { "https://www.butwalhacks.com/": "1", "https://www.butwalhacks.com/about": "9", "https://www.butwalhacks.com/new": "4" } };

  it("returns added, changed and removed URLs, not unchanged ones", () => {
    expect(changedUrls(prev, next).sort()).toEqual(
      ["https://www.butwalhacks.com/about", "https://www.butwalhacks.com/new", "https://www.butwalhacks.com/old"].sort(),
    );
  });

  it("returns nothing without a previous manifest instead of resubmitting everything", () => {
    expect(changedUrls(null, next)).toEqual([]);
    expect(changedUrls({}, next)).toEqual([]);
  });
});

describe("helpers", () => {
  it("sitemapUrls reads <loc> values and decodes entities", () => {
    const xml = `<urlset><url><loc>https://www.butwalhacks.com/</loc></url><url><loc>https://www.butwalhacks.com/a?x=1&amp;y=2</loc></url></urlset>`;
    expect(sitemapUrls(xml)).toEqual(["https://www.butwalhacks.com/", "https://www.butwalhacks.com/a?x=1&y=2"]);
  });

  it("ownUrls keeps only this host and drops duplicates", () => {
    expect(ownUrls(["https://www.butwalhacks.com/a", "https://www.butwalhacks.com/a", "https://app.butwalhacks.com/x", "nope"])).toEqual([
      "https://www.butwalhacks.com/a",
    ]);
  });

  it("buildId is unique per CI run and 'local' elsewhere", () => {
    expect(buildId({})).toBe("local");
    expect(buildId({ GITHUB_SHA: "abc", GITHUB_RUN_ID: "42", GITHUB_RUN_ATTEMPT: "2" })).toBe("abc.42.2");
  });
});

describe("buildManifest", () => {
  const dir = mkdtempSync(join(tmpdir(), "indexnow-"));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it("hashes the exported page for every sitemap URL and lists missing ones", () => {
    mkdirSync(join(dir, "events"));
    writeFileSync(join(dir, "index.html"), "<body>Home</body>");
    writeFileSync(join(dir, "about.html"), "<body>About</body>");
    writeFileSync(join(dir, "events/index.html"), "<body>Events</body>");
    writeFileSync(
      join(dir, "sitemap.xml"),
      ["/", "/about", "/events", "/gone"].map((p) => `<url><loc>https://www.butwalhacks.com${p}</loc></url>`).join(""),
    );
    const m = buildManifest(dir, "b1");
    expect(m.build).toBe("b1");
    expect(Object.keys(m.pages)).toEqual(["https://www.butwalhacks.com/", "https://www.butwalhacks.com/about", "https://www.butwalhacks.com/events"]);
    expect(m.missing).toEqual(["https://www.butwalhacks.com/gone"]);
  });
});

describe("submit", () => {
  it("POSTs host, key, keyLocation and urlList to api.indexnow.org", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response(null, { status: 202 }));
    await submit(["https://www.butwalhacks.com/about"], { fetchImpl, log: () => {} });
    expect(fetchImpl).toHaveBeenCalledOnce();
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("https://api.indexnow.org/indexnow");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({
      host: SITE_HOST,
      key: INDEXNOW_KEY,
      keyLocation: KEY_LOCATION,
      urlList: ["https://www.butwalhacks.com/about"],
    });
  });

  it("batches at the IndexNow limit and throws on a rejected request", async () => {
    const urls = Array.from({ length: MAX_URLS_PER_REQUEST + 1 }, (_, i) => `https://www.butwalhacks.com/p${i}`);
    const ok = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
    await submit(urls, { fetchImpl: ok, log: () => {} });
    expect(ok).toHaveBeenCalledTimes(2);

    const bad = vi.fn().mockResolvedValue(new Response("Key not valid", { status: 403 }));
    await expect(submit(urls.slice(0, 1), { fetchImpl: bad, log: () => {} })).rejects.toThrow(/403/);
  });
});
