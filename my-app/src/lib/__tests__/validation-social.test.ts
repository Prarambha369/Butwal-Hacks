import { describe, it, expect } from "vitest";
import { getSocialLinkError } from "../validation";

describe("getSocialLinkError", () => {
  it("rejects a value that is not a profile URL and accepts a real one", () => {
    expect(getSocialLinkError("github", "not-a-valid-url")).toBeTruthy();
    expect(getSocialLinkError("github", "https://github.com/octocat")).toBeNull();
  });
});
