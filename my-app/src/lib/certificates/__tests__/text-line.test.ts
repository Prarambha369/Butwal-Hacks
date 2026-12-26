import { PDFDocument, StandardFonts, rgb, type PDFPage } from "pdf-lib";
import { describe, expect, it, vi } from "vitest";
import { layoutLine } from "@/lib/certificates/text-line";

const color = rgb(0, 0, 0);

async function line(text: string) {
  const doc = await PDFDocument.create();
  return layoutLine(doc, text, { font: await doc.embedFont(StandardFonts.HelveticaBold), bold: true, color });
}

/** What the line puts on a page: text as text, Nepali as pictures. */
function drawn(laid: Awaited<ReturnType<typeof line>>, rotation = 0) {
  const page = { drawText: vi.fn(), drawImage: vi.fn() };
  laid.draw(page as unknown as PDFPage, { x: 100, y: 50, size: 20, rotation });
  return { texts: page.drawText.mock.calls, images: page.drawImage.mock.calls.map(([, at]) => at) };
}

describe("layoutLine", () => {
  it("keeps the English part as text and draws the Nepali part after it", async () => {
    const laid = await line("Asha शर्मा");
    const { texts, images } = drawn(laid);
    expect(texts.map(([text]) => text)).toEqual(["Asha "]);
    expect(images).toHaveLength(1);
    expect(images[0].x).toBeGreaterThan(100);
    expect(images[0].x + images[0].width).toBeCloseTo(100 + laid.widthAt(20));
  });

  it("sets Nepali on the baseline, with only what hangs under it below", async () => {
    // त stands on the line; the vowel sign in तु hangs well under it.
    const [flat] = drawn(await line("त")).images;
    const [hanging] = drawn(await line("तु")).images;
    expect(flat.y).toBeCloseTo(49.5, 0);
    expect(hanging.y).toBeLessThan(47);
  });

  it("turns the pictures with the line", async () => {
    const [image] = drawn(await line("Asha तु"), 90).images;
    // Straight up from x=100: "below the line" is now to the right.
    expect(image.x).toBeGreaterThan(103);
    expect(image.y).toBeGreaterThan(50);
  });

  it("prints ? for a character neither font has", async () => {
    expect(await line("आशा 🎉")).toMatchObject({ text: "आशा ?", replacedCount: 1 });
    // The joiner inside an emoji must not reach pdf-lib, which would throw.
    expect(await line("👩‍💻")).toMatchObject({ text: "???", replacedCount: 3 });
  });
});
