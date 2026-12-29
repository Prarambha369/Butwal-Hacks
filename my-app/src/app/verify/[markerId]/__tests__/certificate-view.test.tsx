import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { VerifiedCertificate } from "@/lib/verify/resolve";
import { layoutHackday2026Preview } from "@/lib/certificates/hackday-2026";
import { CertificateView } from "../certificate-view";

// The real preview is an async server component; its layout is tested below.
vi.mock("../certificate-preview", () => ({
  CertificatePreview: ({ label }: { label: string }) => <div role="img" aria-label={label} />,
}));

const base: VerifiedCertificate = {
  id: "11111111-1111-1111-1111-111111111111",
  issue_date: "2026-12-26T06:00:00Z",
  created_at: "2026-12-26T06:00:00Z",
  status: "issued",
  certificate_number: "BH-HD26-TEST01",
  design: "hackday-2026",
  award: null,
  team_name: "Byte Builders",
  events: { id: "e1", title: "HackDay Butwal" },
  profile: { id: "p1", full_name: "Asha Thapa", bh_id: "BH-1234", is_listed: true, is_claimed: true },
};

const view = (over: Partial<VerifiedCertificate> = {}) =>
  renderToStaticMarkup(<CertificateView certificate={{ ...base, ...over }} />);

describe("CertificateView", () => {
  it("shows a winner the preview, the award and the three actions", () => {
    const html = view({ award: "1st Prize" });
    expect(html).toContain('role="img"');
    expect(html).toContain("Awarded 1st Prize at HackDay Butwal.");
    expect(html).toContain('href="/api/certificates/BH-HD26-TEST01/pdf"');
    expect(html).toContain("linkedin.com/profile/add");
    expect(html).toContain("Copy link");
  });

  it("does not call a participant a winner", () => {
    const html = view();
    expect(html).toContain("For taking part in HackDay Butwal.");
    expect(html).not.toMatch(/Awarded|won|Achievement/i);
  });

  it("says in words that it is revoked, with no preview or actions", () => {
    const html = view({ status: "revoked" });
    expect(html).toContain("This certificate has been revoked");
    expect(html).not.toContain("it is valid.");
    expect(html).not.toContain('role="img"');
    expect(html).not.toContain("/pdf");
    expect(html).not.toContain("linkedin.com");
  });

  it("gives a private holder no BH-ID or profile link", () => {
    const html = view({ profile: { id: "p1", full_name: "Asha Thapa", bh_id: "BH-1234", is_listed: false, is_claimed: true } });
    expect(html).toContain("Asha Thapa");
    expect(html).not.toContain("BH-1234");
  });

  it.each([false, null, undefined])("shows nothing about the holder while is_claimed is %s", (is_claimed) => {
    const html = view({ award: "1st Prize", profile: { ...base.profile!, is_claimed } });
    expect(html).toContain("This certificate has not been claimed yet");
    expect(html).toContain("HackDay Butwal");
    expect(html).toContain("Claim my certificate");
    expect(html).toContain("returnTo=/dashboard/hacker/certificates");
    expect(html).not.toMatch(/Asha|Byte Builders|1st Prize|BH-1234|Achievement|role="img"|\/pdf|linkedin/);
  });

  it("still says revoked for an unclaimed certificate, with no claim button", () => {
    const html = view({ status: "revoked", profile: null });
    expect(html).toContain("This certificate has been revoked");
    expect(html).not.toContain("Claim my certificate");
  });

  it("has no preview for a certificate without the new design", () => {
    expect(view({ design: null })).not.toContain('role="img"');
  });
});

describe("layoutHackday2026Preview", () => {
  const input = { fullName: "Asha Thapa", certificateNumber: "BH-HD26-TEST01", issueDate: base.issue_date };
  let long: Awaited<ReturnType<typeof layoutHackday2026Preview>>;
  beforeAll(async () => {
    long = await layoutHackday2026Preview({ ...input, fullName: "Very Long Name ".repeat(8) });
  });

  it("shrinks a long name to the width the PDF allows", () => {
    expect(long.name.width).toBeCloseTo(680);
    expect(long.name.size).toBeLessThan(46);
  });

  it("picks the ElevenLabs artwork for the same awards as the PDF", async () => {
    expect(long.background).toBe("bg-standard.pdf");
    expect((await layoutHackday2026Preview({ ...input, award: "1st Prize" })).background).toBe("bg-elevenlabs.pdf");
  });
});
