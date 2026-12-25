import { inflateSync } from "node:zlib";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { generateCertificatesPdf, type CertificateData, type EventInfo } from "@/lib/pdf/certificate-export";

const EVENT: EventInfo = {
  title: "Butwal Hacks 2026",
  startDate: "2026-07-15T00:00:00Z",
  endDate: "2026-07-16T00:00:00Z",
  location: "Butwal, Nepal",
};

const ALICE: CertificateData = {
  attendeeName: "Alice Gurung",
  bhId: "BH-26-042",
  eventTitle: "Butwal Hacks 2026",
  eventDate: "July 15, 2026",
  issueDate: "July 16, 2026",
  certificateId: "cert-abc-123",
};

/** Every line of text in the file, with where it starts and how big it is. */
function printed(bytes: Uint8Array) {
  const file = Buffer.from(bytes);
  const lines: { text: string; x: number; size: number }[] = [];
  for (let at = file.indexOf("stream\n"); at >= 0; at = file.indexOf("stream\n", at + 1)) {
    if (file.subarray(at - 3, at).toString() === "end") continue;
    let body: string;
    try {
      body = inflateSync(file.subarray(at + 7, file.indexOf("endstream", at))).toString("latin1");
    } catch {
      continue;
    }
    for (const [, size, x, hex] of body.matchAll(/ ([\d.]+) Tf\n[^<]*?1 0 -?0 1 ([\d.]+) [\d.]+ Tm\n<([0-9A-F]*)> Tj/g)) {
      lines.push({ text: Buffer.from(hex, "hex").toString("latin1"), x: Number(x), size: Number(size) });
    }
  }
  return lines;
}

describe("generateCertificatesPdf", () => {
  it("prints each certificate on its own page", async () => {
    const bytes = await generateCertificatesPdf([ALICE, { ...ALICE, attendeeName: "Bob Sharma" }], EVENT);
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(2);
    const text = printed(bytes).map((l) => l.text);
    expect(text).toEqual(
      expect.arrayContaining([
        "CERTIFICATE OF ACHIEVEMENT",
        "BUTWAL HACKS 2026",
        "ALICE GURUNG",
        "BOB SHARMA",
        "BH-26-042",
        "July 15, 2026",
        "Butwal, Nepal",
        "Issue date: July 16, 2026",
        "/cert-abc-123",
      ]),
    );
  });

  it("leaves out the place when the event has none", async () => {
    const text = printed(await generateCertificatesPdf([ALICE], { ...EVENT, location: null })).map((l) => l.text);
    expect(text).not.toContain("Location:");
  });

  it("keeps the title and a very long name inside the page", async () => {
    const attendeeName = "Alexandria Bartholomew Gurung Shrestha Maharjan Thapa Magar";
    const lines = printed(await generateCertificatesPdf([{ ...ALICE, attendeeName }], EVENT));
    const title = lines.find((l) => l.text === "CERTIFICATE OF ACHIEVEMENT")!;
    const name = lines.find((l) => l.text === attendeeName.toUpperCase())!;
    // Centred, so the room on the left is the room on the right.
    expect(title.x).toBeGreaterThanOrEqual(54);
    expect(title.x).toBeLessThan(110);
    expect(name.x).toBeCloseTo(54, 0);
    expect(name.size).toBeLessThan(26);
  });

  it("prints a Nepali name instead of stray symbols", async () => {
    const bytes = await generateCertificatesPdf([{ ...ALICE, attendeeName: "आशा शर्मा" }], EVENT);
    expect(Buffer.from(bytes).toString("latin1")).toContain("/Subtype /Image");
    expect(printed(bytes).map((l) => l.text)).not.toContainEqual(expect.stringMatching(/\?|à¤/));
  });
});
