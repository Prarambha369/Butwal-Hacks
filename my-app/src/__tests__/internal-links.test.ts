import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, expect, it, vi } from "vitest";

const DAY = 864e5;
const rows: Record<string, object[]> = {
  events: [
    { slug: "started-event", start_date: new Date(Date.now() - DAY).toISOString(), projects: [{ count: 2 }] },
    { slug: "hackday-butwal", start_date: new Date(Date.now() - DAY).toISOString(), projects: [{ count: 0 }] },
    { slug: "coming-event", start_date: new Date(Date.now() + DAY).toISOString(), projects: [{ count: 1 }] },
  ],
  blog_posts: [{ slug: "a-post", published_at: "2026-01-01", updated_at: null, cover_image: null }],
};
vi.mock("@/utils/supabase", () => ({
  createServiceClient: () => ({
    from: (table: string) => {
      const query: Record<string, unknown> = {
        then: (done: (v: unknown) => void) => done({ data: rows[table] ?? [], error: null }),
      };
      for (const m of ["select", "eq", "not", "limit"]) query[m] = () => query;
      return query;
    },
  }),
}));

import nextConfig from "../../next.config";
import sitemap from "../app/sitemap";

const SRC = join(process.cwd(), "src");
const list = (dir: string) => readdirSync(dir, { recursive: true, encoding: "utf8" });
const files = list(SRC);

/** Path segments, without (group) folders. */
const segments = (path: string) => path.split("/").filter((s) => s && !/^\(.*\)$/.test(s));

// Every page, route handler and public file. Catch-alls are left out: the
// dashboard's [...missing] page would make any dead dashboard link look alive.
const targets = [
  ...files
    .filter((f) => /^app\/(.*\/)?(page|route)\.tsx?$/.test(f) && !f.includes("[..."))
    .map((f) => dirname(f).slice("app".length)),
  ...list(join(process.cwd(), "public")),
].map(segments);

/** Each ${value} becomes a "*". One cut off by a quote inside it is a query string, and goes. */
const pattern = (path: string) => path.replace(/\$\{[^{}]*\}/g, "*").replace(/\$\{.*$/, "");

/**
 * A [param] folder takes any value. A ${value} in the link only fits a [param]
 * folder, or part of a file name ("${slug}.pdf").
 */
function hasPage(path: string): boolean {
  const link = segments(pattern(path));
  const fits = (target: string, part: string) =>
    target.startsWith("[") ||
    target === part ||
    (part !== "*" && part.includes("*") && target.startsWith(part.split("*")[0]) && target.endsWith(part.split("*").at(-1)!));
  return targets.some((t) => t.length === link.length && t.every((segment, i) => fits(segment, link[i])));
}

// Served by the Auth0 SDK in proxy.ts, so they have no file.
const AUTH_ROUTES = ["/auth/login", "/auth/logout", "/auth/profile"];
// `/dashboard/${role}`, where the role is one that has a dashboard.
const ROLE_DASHBOARD = "/dashboard/*";

describe("internal links", () => {
  it("every fixed link in the code has a page or a redirect", async () => {
    const known = [
      ...(await nextConfig.redirects!()).map((r) => r.source),
      ...AUTH_ROUTES,
      ROLE_DASHBOARD,
    ];
    // href, router.push/replace, redirect(), revalidatePath(), appUrl() and
    // fetch() with a literal path, with or without a site address in front.
    const LINK =
      /(?:\bhref\s*[:=]\s*\{?\s*|\b(?:router\.(?:push|replace)|redirect|permanentRedirect|revalidatePath|appUrl|fetch)\(\s*)["'`](?:\$\{(?:APP_URL|SITE_URL)\}|https:\/\/(?:www\.|app\.)?butwalhacks\.com)?(\/(?:\$\{[^}]*\}|[^"'`?#$])*)/g;

    let checked = 0;
    const dead: string[] = [];
    for (const file of files) {
      if (!/\.tsx?$/.test(file) || file.includes("__tests__")) continue;
      for (const [, path] of readFileSync(join(SRC, file), "utf8").matchAll(LINK)) {
        checked++;
        if (!hasPage(path) && !known.includes(pattern(path))) dead.push(`${file}: ${path}`);
      }
    }
    expect(dead).toEqual([]);
    // Guards against a scan that quietly matches nothing.
    expect(checked).toBeGreaterThan(200);
  });

  it("every redirect leads to a page", async () => {
    const rules = await nextConfig.redirects!();
    const sources = rules.map((r) => r.source);
    const dead = rules
      .map((r) => r.destination.replace(/:\w+/g, "${}").split(/[?#]/)[0])
      .filter((path) => path.startsWith("/") && !hasPage(path) && !sources.includes(path));
    expect(dead).toEqual([]);
  });

  it("knows a dead link when it sees one", () => {
    expect(hasPage("/events/${slug}/projects")).toBe(true);
    expect(hasPage("/projects/${project.id}/edit")).toBe(false);
    expect(hasPage("/dashboard/maintainer/role-requests")).toBe(false);
  });
});

describe("sitemap", () => {
  it("lists only addresses that have a page", async () => {
    const paths = (await sitemap()).map((e) => new URL(e.url).pathname);
    expect(paths.filter((path) => !hasPage(path))).toEqual([]);
  });

  it("lists an event's projects only once it has started and has some", async () => {
    const paths = (await sitemap()).map((e) => new URL(e.url).pathname);
    expect(paths).toEqual(
      expect.arrayContaining([
        "/events/hackday-butwal",
        "/events/daydream-butwal",
        "/events/started-event/projects",
        "/events/coming-event",
        "/docs/engineering/environment-setup",
      ]),
    );
    expect(paths.filter((path) => path.endsWith("/projects"))).toEqual(["/projects", "/events/started-event/projects"]);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it("sends the app's copy to the main site in one hop", async () => {
    const rule = (await nextConfig.redirects!()).find((r) => r.source === "/sitemap.xml");
    expect(rule).toMatchObject({ destination: "https://www.butwalhacks.com/sitemap.xml", permanent: true });
    const host = new RegExp(`^${(rule!.has![0] as { value: string }).value}$`);
    expect(host.test("app.butwalhacks.com")).toBe(true);
    expect(host.test("www.butwalhacks.com")).toBe(false);
  });
});
