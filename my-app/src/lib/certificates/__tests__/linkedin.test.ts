import { describe, expect, it } from "vitest";
import { buildLinkedInCertUrl } from "@/lib/certificates/linkedin";

describe("buildLinkedInCertUrl", () => {
  it("builds a pre-filled LinkedIn certification URL for a participant", () => {
    const raw = buildLinkedInCertUrl({
      eventTitle: "HackDay Butwal",
      award: null,
      issueDate: "2026-01-17T06:00:00Z",
      certId: "BH-HD26-7K4QXM",
      verifyUrl: "https://www.butwalhacks.com/verify/BH-HD26-7K4QXM",
    });

    expect(raw).not.toBeNull();
    const url = new URL(raw!);
    expect(url.origin + url.pathname).toBe("https://www.linkedin.com/profile/add");
    expect(url.searchParams.get("startTask")).toBe("CERTIFICATION_NAME");
    expect(url.searchParams.get("name")).toBe("HackDay Butwal: Certificate of Participation");
    expect(url.searchParams.get("organizationName")).toBe("Butwal Hacks");
    expect(url.searchParams.get("issueYear")).toBe("2026");
    expect(url.searchParams.get("issueMonth")).toBe("1");
    expect(url.searchParams.get("certId")).toBe("BH-HD26-7K4QXM");
    expect(url.searchParams.get("certUrl")).toBe("https://www.butwalhacks.com/verify/BH-HD26-7K4QXM");
  });

  it("uses the award name and properly encodes special characters", () => {
    const raw = buildLinkedInCertUrl({
      eventTitle: "HackDay & Build Night",
      award: "1st Prize — AI & Web",
      issueDate: "2026-01-17T06:00:00Z",
      certId: "BH-HD26-M2XTR8",
      verifyUrl: "https://www.butwalhacks.com/verify/BH-HD26-M2XTR8",
    });

    const url = new URL(raw!);
    expect(url.searchParams.get("name")).toBe("HackDay & Build Night: 1st Prize — AI & Web");
    expect(raw).toContain("HackDay+%26+Build+Night");
  });

  it("rolls issueMonth and issueYear forward at the Nepal midnight month boundary", () => {
    // 2026-01-31T18:15:00Z is 2026-02-01 00:00:00 in Asia/Kathmandu (+05:45).
    const feb = new URL(
      buildLinkedInCertUrl({
        eventTitle: "HackDay Butwal",
        issueDate: "2026-01-31T18:15:00Z",
        certId: "BH-HD26-9RWCF5",
        verifyUrl: "https://www.butwalhacks.com/verify/BH-HD26-9RWCF5",
      })!,
    );
    expect(feb.searchParams.get("issueYear")).toBe("2026");
    expect(feb.searchParams.get("issueMonth")).toBe("2");

    // 2026-12-31T18:15:00Z is 2027-01-01 00:00:00 in Asia/Kathmandu.
    const nextYear = new URL(
      buildLinkedInCertUrl({
        eventTitle: "HackDay Butwal",
        issueDate: "2026-12-31T18:15:00Z",
        certId: "BH-HD26-9RWCF5",
        verifyUrl: "https://www.butwalhacks.com/verify/BH-HD26-9RWCF5",
      })!,
    );
    expect(nextYear.searchParams.get("issueYear")).toBe("2027");
    expect(nextYear.searchParams.get("issueMonth")).toBe("1");
  });

  it("returns null when required fields or issue date are invalid", () => {
    expect(
      buildLinkedInCertUrl({
        eventTitle: "",
        issueDate: "2026-01-17T06:00:00Z",
        certId: "c1",
        verifyUrl: "https://www.butwalhacks.com/verify/c1",
      }),
    ).toBeNull();
    expect(
      buildLinkedInCertUrl({
        eventTitle: "HackDay Butwal",
        issueDate: "not-a-date",
        certId: "c1",
        verifyUrl: "https://www.butwalhacks.com/verify/c1",
      }),
    ).toBeNull();
  });
});
