import { describe, it, expect } from "vitest";
import { ORG_OVERVIEW, ORG_DOCS, matchOrgKnowledge } from "../org-knowledge";

const allText = ORG_OVERVIEW + ORG_DOCS.map((d) => d.content).join(" ");

describe("built-in org knowledge", () => {
  it.each(ORG_DOCS.flatMap((d) => d.ask.map((q) => [d.id, q] as const)))("%s answers %s", (id, q) => {
    const match = matchOrgKnowledge(q);
    // "What is Butwal Hacks?" is answered by the overview alone.
    expect([...match.docs.map((d) => d.id), ...(match.overview ? ["about"] : [])]).toContain(id);
  });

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

  it("treats a question naming the organisation as an overview question", () => {
    expect(matchOrgKnowledge("What is Butwal Hacks?").overview).toBe(true);
    expect(matchOrgKnowledge("what's butwalhacks").overview).toBe(true);
    expect(matchOrgKnowledge("Tell me about Butwal Hacks").overview).toBe(true);
    expect(matchOrgKnowledge("What does Butwal Hacks do?").overview).toBe(true);
  });

  it("does not treat every mention of the name as an overview question", () => {
    const m = matchOrgKnowledge("What does Butwal Hacks' privacy policy say about cookies?");
    expect(m.overview).toBe(false);
    expect(m.docs).toHaveLength(0);
  });

  it("matches the events and joining docs by keyword", () => {
    expect(matchOrgKnowledge("upcoming events").docs.map((d) => d.id)).toContain("events");
    expect(matchOrgKnowledge("how to join").docs.map((d) => d.id)).toContain("join");
  });

  it("matches nothing for an unrelated question", () => {
    const m = matchOrgKnowledge("How do I hack my neighbour's wifi?");
    expect(m.overview).toBe(false);
    expect(m.docs).toHaveLength(0);
  });
});
