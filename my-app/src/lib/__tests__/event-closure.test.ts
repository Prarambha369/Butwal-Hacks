import { expect, it } from "vitest";
import { finishedLabel } from "@/lib/event-closure";

const now = Date.parse("2026-06-20T00:00:00Z");
const past = "2026-06-19T00:00:00Z";
const future = "2026-06-21T00:00:00Z";

it("says nothing is left only when the event is over and everyone who attended has a certificate", () => {
  expect(finishedLabel(past, ["a", "b"], ["a", "b"], now)).toBe("Certificates already issued");
  expect(finishedLabel(past, ["a", "b"], ["a"], now)).toBeNull();
  expect(finishedLabel(past, [], [], now)).toBe("Event finished");
  expect(finishedLabel(future, ["a"], ["a"], now)).toBeNull();
});
