import { describe, it, expect } from "vitest";
import { ORG_OVERVIEW, ORG_DOCS } from "../org-knowledge";

const allText = ORG_OVERVIEW + ORG_DOCS.map((d) => d.content).join(" ");

describe("built-in org knowledge", () => {
  it.each([
    /open collective/i,
    /nepal hacks|77 ?hacks/i,
    /100%|all funds/i,
    /bashyal@/i,
    /police approached|government-led/i,
    /(food|meals|catering|drinks).{0,40}(need|help)/i,
  ])("does not claim %s", (claim) => {
    expect(allText).not.toMatch(claim);
  });
});
