// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { EventPhase } from "@/lib/event-status";

let phase: EventPhase | null = null;
vi.mock("../event-registration", () => ({ useEventRegistration: () => ({ phase, eventSlug: "hack" }) }));

import { SubmittedProjectsLink } from "../event-actions";

afterEach(cleanup);

it.each([
  ["before the browser knows the time", false, null, false],
  ["while registration is open", false, "open", false],
  ["just before the start", false, "closing-soon", false],
  ["once it starts, on a page built earlier", false, "live", true],
  ["in the built page of a past event", true, null, true],
] as const)("%s", (_when, started, now, shown) => {
  phase = now;
  render(<SubmittedProjectsLink started={started} />);
  const link = screen.queryByRole("link", { name: "Submitted projects" });
  expect(link?.getAttribute("href") ?? null).toBe(shown ? "/events/hack/projects" : null);
});
