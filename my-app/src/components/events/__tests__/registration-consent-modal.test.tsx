// @vitest-environment happy-dom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import CookieConsentBanner from "@/components/cookie-consent-banner";
import RegistrationConsentModal from "@/components/events/registration-consent-modal";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const layer = (root: HTMLElement) =>
  Number(root.querySelector(".fixed")!.className.match(/\bz-\[?(\d+)/)![1]);

it("sits above the cookie banner, which would cover its Confirm button", () => {
  localStorage.clear();
  vi.useFakeTimers();
  const banner = render(<CookieConsentBanner />).container;
  act(() => vi.advanceTimersByTime(2000));
  const dialog = render(<RegistrationConsentModal onClose={vi.fn()} onConfirm={vi.fn()} />).container;
  expect(layer(dialog)).toBeGreaterThan(layer(banner));
});
