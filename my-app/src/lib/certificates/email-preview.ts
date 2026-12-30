import fs from "node:fs";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import QRCode from "qrcode";
import sharp from "sharp";
import { layoutHackday2026Preview, type Hackday2026Input } from "./hackday-2026";
import { hexToRgb, NEPALI, shapeNepali } from "./text-line";

/**
 * The small picture of the certificate inside the email, from the same layout
 * as the PDF. Text is drawn as glyph outlines: the server has no fonts of its
 * own for an SVG to fall back on. Nepali is shaped by sharp, as in the PDF,
 * because this fontkit build cannot shape it.
 */

const fontFile = (name: string) =>
  fontkit.create(fs.readFileSync(path.join(process.cwd(), "src/lib/certificates/fonts", `${name}.ttf`)));
type Font = ReturnType<typeof fontFile>;
/** The certificate's ink, as the PDF has it. */
const INK = "#0b0b0b";
type Run = { text: string; font: Font; bold?: boolean };

/** Outlines for consecutive runs on one baseline, starting at x = 0. */
async function outline(runs: Run[], size: number, tracking = 0) {
  let x = 0;
  let paths = "";
  for (const run of runs) {
    for (const [i, piece] of run.text.split(NEPALI).entries()) {
      if (!piece) continue;
      // split() puts what the pattern matched at the odd places.
      if (i % 2) {
        const { png, width, height, below } = await shapeNepali(piece, run.bold === true, hexToRgb(INK));
        paths += `<image href="data:image/png;base64,${png.toString("base64")}" x="${x}" y="${(below - height) * size}" width="${width * size}" height="${height * size}"/>`;
        x += width * size;
        continue;
      }
      const scale = size / run.font.unitsPerEm;
      // Tracked lines are set letter by letter in the PDF, so no ligatures here.
      for (const chunk of tracking ? [...piece] : [piece]) {
        const { glyphs, positions } = run.font.layout(chunk);
        glyphs.forEach((glyph, g) => {
          const { xAdvance, xOffset, yOffset } = positions[g];
          paths += `<path transform="translate(${x + xOffset * scale} ${-yOffset * scale}) scale(${scale} ${-scale})" d="${glyph.path.toSVG()}"/>`;
          x += xAdvance * scale;
        });
        x += tracking;
      }
    }
  }
  return { paths, width: x - tracking };
}

type Line = Awaited<ReturnType<typeof outline>>;
const centred = (line: Line, y: number) =>
  `<g transform="translate(${640 - line.width / 2} ${y})">${line.paths}</g>`;
const at = (line: Line, x: number, y: number) =>
  `<g transform="translate(${x} ${y})">${line.paths}</g>`;

/** A 600px-wide PNG. */
export async function renderEmailPreview(input: Hackday2026Input): Promise<Buffer> {
  const layout = await layoutHackday2026Preview(input);
  const { title, name, body, certNumber, issueDate } = layout;
  const [regular, bold, heavy, hand] = ["GolosText-wght-400", "GolosText-wght-700", "GolosText-wght-800", "Handlee"].map(fontFile);
  const strong = (text: string) => [{ text, font: bold, bold: true }];
  const [heading, holder, lead, number, date, qr] = await Promise.all([
    outline([{ text: title.text, font: heavy, bold: true }], 28.5, 2.6),
    outline([{ text: name.text, font: hand }], name.size),
    outline(body.parts.map((p) => ({ text: p.text, font: p.bold ? bold : regular, bold: p.bold })), body.size, 0.35),
    outline(strong(certNumber.text), 16, 0.5),
    outline(strong(issueDate.text), 16),
    QRCode.toDataURL(input.verifyUrl, { margin: 0, width: 384 }),
  ]);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="424" viewBox="0 0 1280 905" fill="${layout.ink}">
${centred(heading, title.y)}
${centred(holder, name.y)}
${centred(lead, body.y)}
${at(number, 908, certNumber.y)}
${at(date, 908, issueDate.y)}
<image href="${qr}" x="800" y="706" width="92" height="92"/>
</svg>`;

  const artwork = `hackday-2026-${layout.background.replace(/^bg-|\.pdf$/g, "")}.webp`;
  return sharp(path.join(process.cwd(), "public/certificates", artwork))
    .resize(600, 424, { fit: "fill" })
    .composite([{ input: Buffer.from(svg) }])
    .png({ palette: true, quality: 85 })
    .toBuffer();
}
