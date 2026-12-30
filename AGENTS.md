# Butwal Hacks — Agent and Contributor Guide

> The operating manual for anyone or anything changing this repository: setup, verification gates, conventions, and where things live. Owned by the core maintainers. Visual rules are in [DESIGN.md](DESIGN.md); engineering detail is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Contents

- [What this is](#what-this-is)
- [Who it's for](#who-its-for)
- [Quick actions](#quick-actions)
- [Reference](#reference)
  - [Repository layout](#repository-layout)
  - [Key files](#key-files)
  - [Hosting](#hosting)
  - [Access control](#access-control)
  - [TypeScript](#typescript)
  - [API routes](#api-routes)
  - [Database](#database)
  - [Testing](#testing)
  - [Commits](#commits)
  - [Before you open a PR](#before-you-open-a-pr)
- [Troubleshooting](#troubleshooting)
- [See also](#see-also)

## What this is

The single source of truth for changing this codebase without breaking it. It exists because the failure modes here are specific: a mutation route without rate limiting, a service-role query without an authorization check, or a hardcoded hex value instead of a design token. Each of those has broken something before.

## Who it's for

| Audience | Use it for |
|----------|-----------|
| New contributors | Getting a working local environment |
| Autonomous coding agents | Knowing which gates must pass before stopping |
| Reviewers | The checklist a change is judged against |

## Quick actions

**Set up a working environment:**

```bash
git clone https://github.com/Prarambha369/Butwal-Hacks.git
cd Butwal-Hacks
npm install
cp my-app/.env.example my-app/.env.local   # then fill in your keys
git config core.hooksPath .husky/    # enables pre-commit lint + secrets audit
npm run dev                          # → http://localhost:3000
```

Root `package.json` is an npm workspace that delegates the app scripts into `my-app/`: `dev`, `build`, `start`, `lint`, `test`, and `typecheck`. Run them from the root or from `my-app/` interchangeably. `prepare` is the one root-only script — it wires up the git hooks and has no `my-app/` equivalent.

Delegation is per script, not automatic. A script that exists only in `my-app/package.json` and is not listed above fails at the root with `Missing script`, so when you add one, add the matching root entry too.

**Run the verification gates — all five, every time:**

```bash
npm run typecheck    # types (tsc --noEmit)
npm run lint         # ESLint, zero warnings
npm run test         # Vitest
npm run build        # production build
npm run audit:ui     # axe + responsive audit (CI runs it for you; see below)
```

Do not open a PR until all five pass. If a gate cannot run locally, say so
explicitly rather than reporting success.

`audit:ui` needs the built app serving: `npm run build && npm run start`, then
`npm run audit:ui`. It loads 30 public routes at 390/768/1440px
in light and dark (signed-in pages are not audited), and fails on axe violations of impact serious/critical,
horizontal overflow, uncaught page errors, or a 5xx. Screenshots and the JSON
report land in `/tmp/bh-ui-audit`. In CI the same script runs as the **UI Audit**
job — it builds, serves on :3000 and audits `mobile,dark` — so a regression
fails `Quality Gate` even if nobody ran it locally.

## Reference

### Repository layout

```text
Butwal-Hacks/
  my-app/                  # Next.js 16 application
    src/
      app/                 # App Router pages and API routes
      components/          # React components
      lib/                 # Business logic, server actions, types
      hooks/               # Custom hooks
      utils/supabase/      # Client factories
      proxy.ts             # Auth + subdomain routing (Next.js 16 proxy, not middleware.ts)
    e2e/                   # Playwright E2E tests
  policies/                # Canonical policy documents (markdown)
  supabase/migrations/     # SQL migrations, sequentially numbered
  scripts/                 # Operational scripts
  docs/                    # Engineering documentation and diagrams
  .github/workflows/       # CI, app deploy, static-site deploy (Pages), keep-alive
  vercel.json              # App (Vercel) deployment config and cron schedules
```

### Key files

| File | Responsibility |
|------|----------------|
| `src/proxy.ts` | Auth0 session enforcement, role gates, subdomain routing |
| `src/lib/auth0.ts` | Auth0 v4 client |
| `src/lib/auth0-management.ts` | Auth0 Management API for identity linking |
| `src/lib/dashboard-access.ts` | Single source of truth for dashboard predicates |
| `src/lib/rate-limiter.ts` | `withRateLimit()` and the tier table |
| `src/lib/supabase-types.ts` | The `Role` union — five roles |
| `src/lib/supabase-error.ts` | Maps PostgREST codes to distinct messages |
| `src/lib/logger.ts` | Forwards `error` level to Sentry with an `errorId` |
| `src/lib/i18n.ts` | English and Nepali strings |
| `src/lib/policy-registry.ts` | The policy set, the policy version, and the consent contract |
| `src/lib/policy-content.ts` | Reads the canonical policy markdown off disk (server-only) |
| `src/lib/static-site.ts` | Static marketing site vs app split: app paths, excluded routes, `_redirects`, `_headers` |
| `src/lib/app-maintenance.ts` | `APP_MAINTENANCE` flag: while set, app paths show "Under maintenance" on the static site |
| `src/lib/public-reads/` | Public reads for marketing pages (plain server modules, `server-only`) |
| `scripts/build-static.mjs` | Builds the static export for Cloudflare (`npm run static:build`) |
| `scripts/build-calendar.mjs` | Builds the festival calendar site (`npm run calendar:build`); `scripts/festival-cards.mjs` draws its share cards |
| `scripts/indexnow.mjs` | IndexNow key and per-deploy ping of changed pages; full submit via the IndexNow workflow |
| `src/app/globals.css` | All 35 `--bh-*` design tokens and the `bh-*` utilities |

### Hosting

- The marketing site is a **static export** on Cloudflare Pages (project `butwal-hacks-site`, Free plan) at `https://www.butwalhacks.com`; the apex forwards to `www` at Porkbun, which is the only DNS manager. `.github/workflows/static-site.yml` rebuilds and deploys it with `wrangler pages deploy` on push to `main` and on demand.
- `app.butwalhacks.com` is the Next.js app on Vercel (project `butwal-hacks`). While `APP_MAINTENANCE` in `src/lib/app-maintenance.ts` is set, the static site serves an "Under maintenance" page on every app path and a banner on every page. It is `null` while the app is up; set it only if the app has to be paused.
- The festival calendar is a second static site, `https://calendar.butwalhacks.com` (Pages project `butwal-calendar`), built from the same festival pages by `npm run calendar:build` with its own shell in `my-app/calendar-site/`. It is the canonical home of festival pages; www redirects `/festivals/*` there. Link to a festival with `festivalHref()` from `src/lib/festivals.ts`, never a hardcoded `/festivals/...` path. `.github/workflows/calendar-site.yml` builds it on pull requests and deploys it on push to `main`.
- A marketing page must export statically: no `"use server"` module anywhere in its import graph (read through `src/lib/public-reads/`, write through an API route called with `appUrl()`), and no `searchParams`, `cookies()` or `headers()` at render time. Run `npm run static:build` (needs Supabase read env in the shell) when you touch one.
- A page that needs a session belongs to the app: add it to `APP_PREFIXES` and `STATIC_EXCLUDED_ROUTE_DIRS` in `src/lib/static-site.ts`.

Detail: [docs/CLOUDFLARE.md](docs/CLOUDFLARE.md).

### Access control

Five roles, defined in `src/lib/supabase-types.ts`:

```ts
export type Role = "hacker" | "organizer" | "maintainer" | "sponsor" | "lead";
```

| Role | Access |
|------|--------|
| `hacker` | Default. Own profile, events, teams, projects, trust markers |
| `organizer` | Own events from creation through seven days after they end (`ORGANIZER_GRACE_DAYS`). An organizer with no events may create the first one |
| `maintainer` | Maintainer role **and** a verified `@butwalhacks.com` Auth0 email. Fails closed if either is missing |
| `sponsor` | Kept in the role type; no dashboard of its own, lands on the hacker one |
| `lead` | Community lead label; falls through to the hacker dashboard |

An event has one main organizer (`events.organizer_id`) and any number of co-organizers (`event_organizers`, any role). Ask `runsEvent()` in `src/lib/event-organizers.ts`; never compare `organizer_id` by hand. Only the main organizer may close or delete the event or change its organizers.

**Two rules that are not optional:**

1. Route guards call the predicates in `src/lib/dashboard-access.ts`. Do not re-derive role logic inline in a layout or page.
2. `createServiceClient()` bypasses RLS, so every call using it must be preceded by an authorization check. Service role plus no auth check equals a public write endpoint.

### TypeScript

- Strict mode is on. No `any` in new code; use `unknown` with a type guard.
- If an `any` is genuinely unavoidable, leave a `// ponytail:` comment explaining why.
- Prefer server components. Add `"use client"` only when you need hooks, state, or browser APIs.
- Prefix unused parameters with `_`.

### API routes

- `POST`, `PUT`, `PATCH`, and `DELETE` handlers are wrapped in `withRateLimit()`.
- Every request body is parsed through a Zod schema before it reaches the database.
- Auth is checked via `auth0.getSession()`; return 401 when absent.
- Errors return `{ error: "message" }` and never leak a stack trace.
- Resource creation returns `{ status: 201 }`.

```ts
import { withRateLimit } from "@/lib/rate-limiter";

export const POST = withRateLimit(handler);                  // user_action: 5/60s
export const POST = withRateLimit(handler, "sensitive");     // 3/60s
```

Rate limit tiers: `public_form` 5/60s, `sensitive` 3/60s, `user_action` 5/60s, `frequent` 10/60s, `bulk` 30/60s, `checkin` 120/60s (counted per signed-in account, not per IP). Pass a third argument to `withRateLimit()` to count the account on any route people use together at an event, as teams, registration and issue-marker do. The limiter fails open when Redis is unreachable.

### Policies and consent

- `policies/` holds the canonical policy documents as markdown. The site renders those same files at `/policies/<slug>`, so the repository and the website cannot drift apart. Edit the markdown, not the rendered page.
- Only policies marked `published: true` in `src/lib/policy-registry.ts` appear on the site: the five participants accept or read (code of conduct, hackathon rules, privacy, registration notices, cheating response). The rest are under review with the legal advisor; their URLs redirect to `/policies` (terms and cookies to their summary pages), and links to them inside published documents render as plain text. Publishing one is a one-line change in the registry, after legal sign-off.
- Terms and cookies also have public-facing summary pages — `/legal/terms` (Terms of Use) and `/cookie-policy` (Cookie Notice) — in plain language. They are summaries, not the canonical text: `policies/TERMS_OF_SERVICE.md` and `COOKIE_POLICY.md` govern. When you change one, update the other in the same PR so they do not disagree. The Privacy Policy has no summary page: `/policies/privacy` renders `policies/PRIVACY_POLICY.md` directly, and `/legal/privacy` permanently redirects there.
- The consent text is in `policies/REGISTRATION_NOTICES.md`, and the version recorded against a registration is `POLICY_VERSION` in `src/lib/policy-registry.ts`. Change one, change the other.
- Consent is refused by default. The registration route rejects a request without the three required acceptances, and no row is written. The marketing opt-in is optional and off unless it was checked.
- Registration consent is immutable once written (enforced by a trigger in migration `144`). Do not add a code path that updates it.
- Suspected cheating and code of conduct reports go to `conduct_reports` through `/api/reports`. Reports are handled discreetly, the reporter may stay anonymous, and a report is never a verdict.

### Database

- Migrations are SQL files in `supabase/migrations/`, sequentially numbered. They are the canonical schema.
- Table-wide checks use `NOT VALID` plus a separate `VALIDATE CONSTRAINT`.
- Read `auth.jwt() ->> 'sub'` in new migrations. Migration `001` used `auth.uid()` inconsistently; do not copy that pattern.
- Two client factories exist: anon for public reads, service role for writes.

### Testing

| Level | Tool | Location |
|-------|------|----------|
| Unit and integration | Vitest | `src/**/__tests__/*.test.ts` |
| End-to-end | Playwright | `my-app/e2e/` |
| Accessibility and responsive layout | axe-core + Playwright | `my-app/scripts/audit-ui.mjs` (`npm run audit:ui`) |

- Mock Supabase with `vi.mock("@/utils/supabase")`. Tests never touch a real database.
- No test signs in to a real account. Cover signed-in behaviour with unit tests and a mocked session.
- Current baseline: 2142 tests across 140 unit and integration files, plus 6 Playwright specs.

### Commits

Use [Conventional Commits](https://www.conventionalcommits.org/):

```text
feat: add bento grid to homepage
fix: auth0 callback loop on logout
docs: update environment setup guide
chore: upgrade next.js to 16.3
refactor: extract rate limiter into lib/
```

### Before you open a PR

- [ ] `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build` all pass
- [ ] `npm run audit:ui` passes (or relies on the CI **UI Audit** job having run it)
- [ ] New mutation routes use `withRateLimit()`
- [ ] New inputs validated with Zod before any database access
- [ ] Every `createServiceClient()` call has an authorization check above it
- [ ] New env vars added to `my-app/.env.example` (names, formats and purpose — never values) in the same PR
- [ ] Any new personal data collection updated in the canonical privacy policy, [policies/PRIVACY_POLICY.md](policies/PRIVACY_POLICY.md) (served at `/policies/privacy`), in the same PR, including whether the data leaves Nepal
- [ ] Any new consent captured or consent wording changed: bump `POLICY_VERSION` in `src/lib/policy-registry.ts` and update [policies/REGISTRATION_NOTICES.md](policies/REGISTRATION_NOTICES.md) in the same PR
- [ ] New migrations are numbered sequentially and additive
- [ ] New UI uses design tokens, not literals — see [DESIGN.md](DESIGN.md)
- [ ] No secrets in the diff

## Troubleshooting

| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| Redirect loop after login | Auth0 Post-Login Action disabled, so the profile is never created | Enable the Action; it syncs the user to Supabase |
| 500 on any protected route | Middleware auth failing — check `src/proxy.ts` and `AUTH0_SECRET` | See [MAINTAINERS.md](MAINTAINERS.md#if-something-breaks-in-production) |
| `NEXT_PUBLIC_SUPABASE_*` wrong only in production | Manual Vercel env drifted from the Supabase-managed value | Delete the manual entries and use the Supabase integration |
| Deploy fails at the migration step | `SUPABASE_DB_URL` is a transaction-pooler URL (port 6543) and cannot run DDL | Use a direct or session-pooler connection string |
| Rate limiting appears disabled | Redis unreachable and the limiter fails open | Check `UPSTASH_REDIS_REST_URL` and quota |
| Colors wrong in dark mode only | A literal hex bypassed the token | See [DESIGN.md](DESIGN.md) |

## See also

- [.github/CONTRIBUTING.md](.github/CONTRIBUTING.md) — the human-facing contributor guide
- [DESIGN.md](DESIGN.md) — visual system reference
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — architecture, ADRs, and engineering detail
- [docs/CLOUDFLARE.md](docs/CLOUDFLARE.md) — the static marketing site on Cloudflare, maintenance mode, cutover and rollback
- [MAINTAINERS.md](MAINTAINERS.md) — deploy, rollback, environment variables, incident notes
- [.github/SECURITY.md](.github/SECURITY.md) — vulnerability reporting
- [PRODUCT.md](PRODUCT.md) — product identity and direction
- [docs/reports/2026-10-security-remediation.md](docs/reports/2026-10-security-remediation.md) — the P0 and P1 authorization defects, sanitized
- [docs/reports/](docs/reports/) — dated historical reports (SEO audit, IA audit, monitoring playbook)
