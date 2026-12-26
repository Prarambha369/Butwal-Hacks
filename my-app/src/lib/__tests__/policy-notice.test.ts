// @vitest-environment happy-dom

import { afterEach, expect, it, vi } from "vitest";
import { isPolicyNoticeOn } from "@/lib/policy-notice";
import { THEME_INIT_SCRIPT } from "@/lib/theme-script";

afterEach(() => vi.useRealTimers());

it.each([
  ["2026-12-27T12:00:00+05:45", true],
  ["2027-01-10T23:59:59+05:45", true],
  ["2027-01-11T00:00:00+05:45", false],
])("at %s the policy notice is shown: %s, in new and in already built pages", (now, shown) => {
  vi.useFakeTimers({ now: new Date(now) });
  document.documentElement.className = "";
  new Function(THEME_INIT_SCRIPT)();
  expect(isPolicyNoticeOn()).toBe(shown);
  expect(document.documentElement.classList.contains("policy-notice-over")).toBe(!shown);
});
