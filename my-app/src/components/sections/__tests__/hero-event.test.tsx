// @vitest-environment happy-dom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("@/components/auth-aware-cta", () => ({ default: () => <a href="/sign-in">Sign in</a> }));

import Hero from "../Hero";
import { nextEventOn } from "@/lib/external-registration";

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const LAST_MINUTE = "2027-01-17T23:59:00+05:45";
const OVER = "2027-01-18T00:00:00+05:45";

it("leads with the event through 17 January 2027 in Nepal", () => {
  vi.setSystemTime(new Date(LAST_MINUTE));
  expect(nextEventOn()).toBe(true);
  render(<Hero eventOn />);
  expect(screen.getByRole("link", { name: /Register free for CyberUtsav Lumbini/ }).getAttribute("href")).toBe(
    "https://registration.cyberutsav.com/butwal",
  );
  expect(screen.getByRole("link", { name: "Event details" }).getAttribute("href")).toBe("/events/cyberutsav-lumbini");
  expect(screen.getByText("15 to 17 January, Lumbini World School, teams of 3")).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Sign in" })).toBeNull();
});

it.each([
  ["on a page built before it", true],
  ["on a page built after it", false],
])("switches itself off when the event is over, %s", (_when, eventOn) => {
  vi.setSystemTime(new Date(OVER));
  expect(nextEventOn()).toBe(false);
  render(<Hero eventOn={eventOn} />);
  expect(screen.queryByText(/CyberUtsav|15 to 17 January/)).toBeNull();
  expect(screen.getByRole("link", { name: "Sign in" })).toBeTruthy();
});

it("switches itself off in a tab that stays open past midnight", () => {
  vi.setSystemTime(new Date(LAST_MINUTE));
  render(<Hero eventOn />);
  act(() => void vi.advanceTimersByTime(60_000));
  expect(screen.queryByText(/CyberUtsav|15 to 17 January/)).toBeNull();
});
