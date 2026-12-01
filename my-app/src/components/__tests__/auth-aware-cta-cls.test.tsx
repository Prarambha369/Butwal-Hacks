// @vitest-environment happy-dom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * Regression guard for the site's largest layout shift.
 *
 * `AuthAwareCta` rendered a loading state built from `inline-flex items-center
 * gap-2` plus whatever padding `className` contributed, wrapping an `h-11`
 * pulse block. The resolved button uses `baseClasses`, which carries
 * `min-h-[44px]`. The two shells therefore measured differently, and swapping
 * between them collapsed the box.
 *
 * Measured on production with a PerformanceObserver carrying source
 * attribution, the Hero CTA row went 64px -> 46px at ~280ms:
 *
 *   t=   0ms  h=64  <div class="...bh-btn-primary..."><div class="h-11 w-32 ...animate-pulse"></div></div>
 *   t= 282ms  h=46  <a class="...min-h-[44px]..." href="/sign-in?returnTo=...">Sign in to Continue</a>
 *
 * That single 18px collapse measured 0.1168 CLS on its own — it moved the Hero
 * terminal up and re-flowed the nav. The Navbar had the same defect with
 * `w-20`/`w-24` skeletons (192px) against the resolved 206px pair.
 *
 * The fix is structural: there is no separate loading shell. The signed-out
 * link is real, clickable markup from the first byte of static HTML (the
 * session probe goes to the app origin, which can be slow or paused, and the
 * old shell kept the button invisible until it settled: ~3.9 s on a
 * throttled load of the live site). Both labels share one grid cell, with
 * only the current one visible, so the box is the same size signed out and
 * signed in. These tests assert that invariant.
 */
let mockAuth: { user: unknown; isLoading: boolean } = { user: null, isLoading: true };

vi.mock("@/components/auth-user-provider", () => ({
  useAuthUser: () => mockAuth,
}));

import AuthAwareCta from "@/components/auth-aware-cta";

const PROPS = {
  actionHref: "/dashboard/hacker",
  actionLabel: "Go to dashboard",
  className: "bh-btn-primary bh-wiggle-hover",
};

function shellOf(container: HTMLElement): HTMLElement {
  const el = container.firstElementChild as HTMLElement;
  expect(el, "component must render a single root element").toBeTruthy();
  return el;
}

afterEach(() => {
  cleanup();
  mockAuth = { user: null, isLoading: true };
});

const SIGN_IN_HREF = "/sign-in?returnTo=%2F";

describe("AuthAwareCta layout stability", () => {
  it("renders the real signed-out link while the session probe is pending", () => {
    mockAuth = { user: undefined, isLoading: true };
    const el = shellOf(render(<AuthAwareCta {...PROPS} />).container);

    expect(el.tagName).toBe("A");
    expect(el.getAttribute("href")).toBe(SIGN_IN_HREF);
    expect(el.hasAttribute("aria-hidden")).toBe(false);
    expect(el.hasAttribute("tabindex")).toBe(false);
    // The visible label is the signed-out one; its icon is not hidden.
    const visible = [...el.querySelectorAll("span > span")].find((s) => !s.classList.contains("invisible"));
    expect(visible?.textContent).toBe("Sign in to Continue");
    expect(visible?.querySelector("svg")?.getAttribute("class")).not.toContain("opacity-0");
  });

  it("gives the pending, signed-out and signed-in states the same box", () => {
    mockAuth = { user: undefined, isLoading: true };
    const pending = shellOf(render(<AuthAwareCta {...PROPS} />).container);
    mockAuth = { user: null, isLoading: false };
    const signedOut = shellOf(render(<AuthAwareCta {...PROPS} />).container);
    mockAuth = { user: { sub: "u1" }, isLoading: false };
    const signedIn = shellOf(render(<AuthAwareCta {...PROPS} />).container);

    // Every sizing class must match, or the swap reflows the page.
    expect(pending.className).toBe(signedOut.className);
    expect(signedIn.className).toBe(signedOut.className);
    expect(signedOut.className).toContain("min-h-[44px]");
    // Both labels are always present, so the width is the wider of the two
    // in every state, never a fixed placeholder.
    for (const el of [pending, signedOut, signedIn]) {
      expect(el.textContent).toContain("Sign in to Continue");
      expect(el.textContent).toContain("Go to dashboard");
      expect(el.innerHTML).not.toMatch(/\bw-(24|32)\b/);
    }
  });

  it("shows the action label when signed in and hides the sign-in label", () => {
    mockAuth = { user: { sub: "u1" }, isLoading: false };
    const el = shellOf(render(<AuthAwareCta {...PROPS} />).container);

    expect(el.getAttribute("href")).toBe("/dashboard/hacker");
    const hidden = el.querySelector('[aria-hidden="true"]');
    expect(hidden?.classList.contains("invisible")).toBe(true);
    expect(hidden?.textContent).toBe("Sign in to Continue");
  });

  it("calls onAction from a button when signed in", () => {
    mockAuth = { user: { sub: "u1" }, isLoading: false };
    const onAction = vi.fn();
    const el = shellOf(render(<AuthAwareCta {...PROPS} onAction={onAction} />).container);
    expect(el.tagName).toBe("BUTTON");
    el.click();
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});
