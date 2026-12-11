// @vitest-environment happy-dom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ph = vi.hoisted(() => ({
  __loaded: true,
  init: vi.fn(),
  opt_out_capturing: vi.fn(),
  opt_in_capturing: vi.fn(),
  has_opted_out_capturing: vi.fn(() => false),
  identify: vi.fn(),
  reset: vi.fn(),
  get_property: vi.fn((): string | undefined => undefined),
  capture: vi.fn(),
}));

vi.mock("posthog-js", () => ({ default: ph }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/components/auth-user-provider", () => ({
  useAuthUser: () => ({ user: null, isLoading: false }),
}));

import { PostHogProvider } from "@/components/posthog-provider";

function fireStorage(newValue: string | null) {
  window.dispatchEvent(new StorageEvent("storage", { key: "bh:cookie-consent", newValue }));
}

describe("PostHog consent across tabs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.setItem("bh:cookie-consent", "granted");
  });
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it("stops capture when consent is withdrawn in another tab", () => {
    render(<PostHogProvider>page</PostHogProvider>);
    act(() => fireStorage(null));
    expect(ph.opt_out_capturing).toHaveBeenCalledTimes(1);
  });

  it("stops capture when another tab switches to denied", () => {
    render(<PostHogProvider>page</PostHogProvider>);
    act(() => fireStorage("denied"));
    expect(ph.opt_out_capturing).toHaveBeenCalledTimes(1);
  });

  it("ignores unrelated storage keys", () => {
    render(<PostHogProvider>page</PostHogProvider>);
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: "bh-theme", newValue: "dark" }));
    });
    expect(ph.opt_out_capturing).not.toHaveBeenCalled();
  });
});
