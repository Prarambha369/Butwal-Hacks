import { describe, expect, it } from "vitest";
import { matchEmail } from "@/lib/gmail";

const ids = (email: string, stored: string[]) => matchEmail(email, stored, (e) => e);

describe("matchEmail", () => {
  it("finds a roster address after a claim rewrote the Gmail spelling", () => {
    expect(ids("binathapa+hack@gmail.com", ["binathapa@gmail.com"])).toEqual(["binathapa@gmail.com"]);
  });

  it("prefers the exact address, keeps ambiguity visible and other domains exact", () => {
    expect(ids("a.b@gmail.com", ["ab@gmail.com", "a.b@gmail.com"])).toEqual(["a.b@gmail.com"]);
    expect(ids("ab@gmail.com", ["a.b@gmail.com", "a.b+x@gmail.com"])).toHaveLength(2);
    expect(ids("a.b@school.edu", ["ab@school.edu"])).toEqual([]);
  });
});
