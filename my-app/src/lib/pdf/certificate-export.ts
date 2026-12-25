/**
 * One PDF with a page per certificate, for an organizer to print an event's
 * whole set: border, title, event, recipient, BH-ID, dates and where to verify.
 */
import { PDFDocument, StandardFonts, type PDFFont } from "pdf-lib";
import { hexToRgb, layoutLine } from "@/lib/certificates/text-line";

const PAGE_W = 612; // US Letter, in points
const PAGE_H = 792;
const MARGIN = 54;
const CENTER = PAGE_W / 2;

export interface CertificateData {
  attendeeName: string
  bhId: string
  eventTitle: string
  eventDate: string
  issueDate: string
  certificateId?: string
}

export interface EventInfo {
  title: string
  startDate: string
  endDate: string
  location?: string | null
}

/** Build the PDF. Each certificate gets its own page. */
export async function generateCertificatesPdf(
  certificates: CertificateData[],
  event: EventInfo,
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const italic = await doc.embedFont(StandardFonts.HelveticaOblique);
  const mono = await doc.embedFont(StandardFonts.Courier);

  for (const cert of certificates) {
    const page = doc.addPage([PAGE_W, PAGE_H]);

    /** Text from `x`, or centred when `x` is left out. Shrinks to stay inside the border. */
    const write = async (text: string, y: number, size: number, font: PDFFont, color: string, x?: number) => {
      const line = await layoutLine(doc, text, { font, bold: font === bold, color: hexToRgb(color) });
      const room = PAGE_W - MARGIN - (x ?? MARGIN);
      const used = size * Math.min(1, room / Math.max(1, line.widthAt(size)));
      line.draw(page, { x: x ?? CENTER - line.widthAt(used) / 2, y, size: used });
    };
    const frame = (inset: number, borderWidth: number, color: string) =>
      page.drawRectangle({
        x: inset,
        y: inset,
        width: PAGE_W - 2 * inset,
        height: PAGE_H - 2 * inset,
        borderWidth,
        borderColor: hexToRgb(color),
      });
    const rule = (from: number, to: number, y: number, thickness: number, color: string) =>
      page.drawLine({ start: { x: from, y }, end: { x: to, y }, thickness, color: hexToRgb(color) });

    const top = PAGE_H - MARGIN;
    frame(MARGIN - 8, 2, "#bebebe");
    frame(MARGIN - 4, 0.5, "#dcdcdc");
    await write("BUTWAL HACKS", top - 12, 10, bold, "#e60000", MARGIN);
    rule(MARGIN, PAGE_W - MARGIN, top - 22, 0.5, "#cccccc");

    await write("CERTIFICATE OF ACHIEVEMENT", top - 70, 28, bold, "#262626");
    rule(CENTER - 80, CENTER + 80, top - 85, 2, "#e60000");
    await write(cert.eventTitle.toUpperCase(), top - 120, 18, bold, "#262626");
    await write("This certificate is proudly presented to", top - 145, 11, italic, "#666666");
    await write(cert.attendeeName.toUpperCase(), top - 190, 26, bold, "#000000");
    await write(cert.bhId, top - 215, 10, mono, "#666666");
    await write("For active participation and contribution to the hackathon.", top - 250, 11, regular, "#4d4d4d");

    const details = [
      ["Event:", cert.eventTitle],
      ["Date:", cert.eventDate],
      ...(event.location ? [["Location:", event.location]] : []),
    ];
    for (const [i, [label, value]] of details.entries()) {
      await write(label, top - 300 - i * 18, 10, bold, "#666666", CENTER - 120);
      await write(value, top - 300 - i * 18, 10, regular, "#333333", CENTER - 65);
    }

    rule(MARGIN, PAGE_W - MARGIN, MARGIN + 50, 0.5, "#d9d9d9");
    await write("Issued by Butwal Hacks — butwalhacks.com", MARGIN + 30, 8, italic, "#666666", MARGIN);
    await write(`Issue date: ${cert.issueDate}`, MARGIN + 18, 8, italic, "#666666", MARGIN);
    // The certificate id completes the address, so the page it names exists.
    await write("Verify at butwalhacks.com/verify", MARGIN + 30, 8, italic, "#666666", PAGE_W - MARGIN - 200);
    await write(`/${cert.certificateId ?? cert.bhId}`, MARGIN + 18, 7, mono, "#666666", PAGE_W - MARGIN - 200);
  }

  return doc.save();
}
