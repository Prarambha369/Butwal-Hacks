// @vitest-environment happy-dom

import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  organizerRedirect,
  maintainerRedirect,
  MAINTENANCE_EMAIL_DOMAIN,
} from "@/lib/dashboard-access";

/**
 * Middleware and layouts must agree on who may enter a section.
 *
 * They are two independent gates on purpose — the proxy can be bypassed, and a
 * layout guard can be forgotten when a route is added. But independence only
 * helps if they agree, so each rule is a predicate in `dashboard-access` that
 * the layout calls.
 *
 * Source-level where it has to be: the proxy and the async layouts read Auth0,
 * so they cannot be rendered here. These prove the lists agree, not that a live
 * session is admitted.
 */

const APP = process.cwd();
const read = (f: string) => readFileSync(resolve(APP, f), "utf8");

const STAFF = {
  role: "maintainer",
  email: `x@${MAINTENANCE_EMAIL_DOMAIN}`,
  emailVerified: true,
};

describe("privileged layouts close the role-only bypass", () => {
  // A profile carrying role='maintainer' on a non-staff address is refused by
  // /dashboard/maintainer. If the organizer layout allowed the role
  // on its own, that refusal was a speed bump: walk one door along and you are
  // in -- and the organizer section holds events and certificate templates.
  it("the organizer layout applies the staff-email check", () => {
    expect(read("src/app/(main)/dashboard/organizer/layout.tsx")).toMatch(/emailVerified/);
  });

  it("the organizer layout passes `subject` through unmodified", () => {
    // Checking that a layout *calls* the predicate is not enough: it can be
    // called with a doctored argument and still look compliant. Passing a
    // rewritten role -- `subject.role === "maintainer" ? "organizer" : ...` --
    // launders a personal-address maintainer straight through the predicate.
    const src = read("src/app/(main)/dashboard/organizer/layout.tsx");
    expect(src).toMatch(/organizerRedirect\(\s*subject\s*,/);
    // No reassignment of the subject or its role before the call.
    expect(src).not.toMatch(/subject\.role\s*=(?!=)/);
    expect(src).not.toMatch(/role:\s*subject\.role\s*===/);
    expect(src).not.toMatch(/(const|let)\s+\w*role\w*\s*=\s*subject\.role/);
  });

  it("organizerRedirect refuses maintainer on a personal address", () => {
    expect(organizerRedirect({ ...STAFF, email: "x@gmail.com" }, [])).not.toBeNull();
    expect(organizerRedirect({ ...STAFF, emailVerified: false }, [])).not.toBeNull();
  });

  it("organizerRedirect admits a verified staff address", () => {
    expect(organizerRedirect(STAFF, [])).toBeNull();
  });
});

describe("no layout gates on role truthiness", () => {
  // The fail-open shape. `profile?.role && ...` skips the whole guard when the
  // profile row is missing, which is how the hacker dashboard rendered for an
  // unknown role.
  for (const file of [
    "src/app/(main)/dashboard/hacker/layout.tsx",
    "src/app/(main)/dashboard/organizer/layout.tsx",
    "src/app/(main)/dashboard/maintainer/layout.tsx",
  ]) {
    it(`${file.split("/").slice(-2).join("/")} has no truthiness gate`, () => {
      expect(read(file)).not.toMatch(/if\s*\(\s*profile\?\.role\s*&&/);
    });
  }
});

describe("each layout delegates to the shared predicates", () => {
  // Otherwise the module is advisory: a layout could keep its own inline rule
  // and drift again the moment someone edits it.
  const cases: [string, RegExp][] = [
    ["src/app/(main)/dashboard/maintainer/layout.tsx", /maintainerRedirect\(/],
    ["src/app/(main)/dashboard/organizer/layout.tsx", /organizerRedirect\(/],
  ];
  for (const [file, pattern] of cases) {
    it(`${file.split("/").slice(-2).join("/")} calls the shared predicate`, () => {
      expect(read(file)).toMatch(pattern);
    });
  }
});

describe("maintainerRedirect is the single staff gate", () => {
  it("is reached by the organizer predicate", () => {
    // Guards against it growing its own divergent copy.
    expect(maintainerRedirect(STAFF)).toBeNull();
    expect(
      read("src/lib/dashboard-access.ts").match(/maintainerRedirect\(/g)?.length ?? 0,
    ).toBeGreaterThanOrEqual(2);
  });
});