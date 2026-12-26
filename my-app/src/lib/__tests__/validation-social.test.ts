import { describe, it, expect } from "vitest";
import { getBioContactError, getSocialLinkError } from "../validation";

describe("getSocialLinkError", () => {
  it("rejects a value that is not a profile URL and accepts a real one", () => {
    expect(getSocialLinkError("github", "not-a-valid-url")).toBeTruthy();
    expect(getSocialLinkError("github", "https://github.com/octocat")).toBeNull();
  });
});

describe("getBioContactError", () => {
  it.each([
    "mail asha@example.com",
    "asha.k+hacks@school.edu.np",
    "asha (at) gmail (dot) com",
    "asha[at]gmail.com",
    "asha @ gmail",
  ])("finds an email address in %j", (bio) => {
    expect(getBioContactError(bio)).toMatch(/email address/);
  });

  it.each([
    "9847012345",
    "Call 984-7012345",
    "98470 12345",
    "98 47 01 23 45",
    "09847012345",
    "+977 984-7012345",
    "+977-71-540000",
    "00977 9847012345",
    "977 9747012345",
    "071-540123",
    "(071) 540 123",
    "01-4123456",
    "\u096F\u096E\u096A\u096D\u0966\u0967\u0968\u0969\u096A\u096B",
    "9847\u200B012345",
    "+91 98765 43210",
    "+1 (415) 555-0132",
  ])("finds a phone number in %j", (bio) => {
    expect(getBioContactError(bio)).toMatch(/phone number/);
  });

  it.each([
    "",
    "Class 12 student in Butwal. I like C++11 and Python 3.12.",
    "Student @ Lumbini. Loves code",
    "Engineer @ fusemachines.com",
    "github.com/asha, asha.dev",
    "Built 3 projects in 2024-2025, SLC 2079/2080, GPA 3.85",
    "BH-26-010, joined 01-02-2026",
    "Reached 1,000,000 users and 120000 stars",
    "\u092E \u092C\u0941\u091F\u0935\u0932\u0915\u094B \u0935\u093F\u0926\u094D\u092F\u093E\u0930\u094D\u0925\u0940, \u0967\u0968 \u0915\u0915\u094D\u0937\u093E",
  ])("leaves %j alone", (bio) => {
    expect(getBioContactError(bio)).toBeNull();
  });
});
