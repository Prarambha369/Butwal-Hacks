// @vitest-environment happy-dom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// PostHog starts unloaded and finishes loading inside init(), as it does in
// the browser: init runs in an effect, after the page view effect's first run.
const ph = vi.hoisted(() => {
  const mock = {
    __loaded: false,
    init: vi.fn(),
    opt_out_capturing: vi.fn(),
    opt_in_capturing: vi.fn(),
    has_opted_out_capturing: vi.fn(() => false),
    identify: vi.fn(),
    reset: vi.fn(),
    get_property: vi.fn((): string | undefined => undefined),
    capture: vi.fn(),
  };
  mock.init.mockImplementation((_token: string, config: { loaded?: (p: typeof mock) => void }) => {
    mock.__loaded = true;
    config.loaded?.(mock);
  });
  return mock;
});

vi.mock("posthog-js", () => ({ default: ph }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/events",
  useSearchParams: () => new URLSearchParams(),
}));
const auth = vi.hoisted(() => ({ user: null, isLoading: false }));
vi.mock("@/components/auth-user-provider", () => ({
  useAuthUser: () => ({ ...auth }),
}));

import { PostHogProvider } from "@/components/posthog-provider";

function pageviews() {
  return ph.capture.mock.calls.filter(([event]) => event === "$pageview");
}

describe("PostHog landing page view", () => {
  beforeEach(() => {
    ph.__loaded = false;
    ph.capture.mockClear();
    ph.init.mockClear();
    auth.isLoading = false;
    ph.reset.mockClear();
    ph.get_property.mockReset();
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN", "phc_test");
  });
  afterEach(() => {
    cleanup();
    localStorage.clear();
    vi.unstubAllEnvs();
  });

  it("sends one page view for the page the visitor lands on", () => {
    localStorage.setItem("bh:cookie-consent", "granted");
    render(<PostHogProvider>page</PostHogProvider>);
    expect(ph.init).toHaveBeenCalledTimes(1);
    expect(pageviews()).toHaveLength(1);
    // PostHog fills in the full URL itself; a relative override breaks web analytics.
    expect(pageviews()[0][1]).not.toHaveProperty("$current_url");
  });

  it("keeps an anonymous visitor's identity across page loads", () => {
    localStorage.setItem("bh:cookie-consent", "granted");
    render(<PostHogProvider>page</PostHogProvider>);
    expect(ph.reset).not.toHaveBeenCalled();
  });

  it("resets once a signed-in visitor has signed out", () => {
    ph.get_property.mockReturnValue("identified");
    localStorage.setItem("bh:cookie-consent", "granted");
    render(<PostHogProvider>page</PostHogProvider>);
    expect(ph.reset).toHaveBeenCalled();
  });

  it("holds the page view for a remembered sign-in until the session check ends", () => {
    ph.get_property.mockReturnValue("identified");
    auth.isLoading = true;
    localStorage.setItem("bh:cookie-consent", "granted");
    const view = render(<PostHogProvider>page</PostHogProvider>);
    expect(pageviews()).toHaveLength(0);

    auth.isLoading = false;
    view.rerender(<PostHogProvider>page</PostHogProvider>);
    expect(ph.reset).toHaveBeenCalled();
    expect(pageviews()).toHaveLength(1);
  });

  it("does not make an anonymous visitor wait for the session check, or count twice", () => {
    auth.isLoading = true;
    localStorage.setItem("bh:cookie-consent", "granted");
    const view = render(<PostHogProvider>page</PostHogProvider>);
    expect(pageviews()).toHaveLength(1);

    auth.isLoading = false;
    view.rerender(<PostHogProvider>page</PostHogProvider>);
    expect(pageviews()).toHaveLength(1);
  });

  it("sends nothing before consent, then the page view once it is granted", () => {
    render(<PostHogProvider>page</PostHogProvider>);
    expect(ph.init).not.toHaveBeenCalled();
    expect(pageviews()).toHaveLength(0);

    act(() => {
      localStorage.setItem("bh:cookie-consent", "granted");
      window.dispatchEvent(new CustomEvent("bh:consent-granted"));
    });
    expect(pageviews()).toHaveLength(1);
  });
});
