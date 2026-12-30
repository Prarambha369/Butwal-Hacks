import path from "node:path";
import { degrees, rgb, type PDFDocument, type PDFFont, type PDFImage, type PDFPage, type RGB } from "pdf-lib";
import sharp from "sharp";
import { isWinAnsi } from "./template";

/**
 * One line of certificate text, in English, Nepali or both.
 *
 * pdf-lib places one glyph per character, but Devanagari needs shaping: letters
 * join, reorder and stack. So Nepali words are shaped by sharp, drawn as
 * pictures, and set on the same baseline as the rest of the line.
 */

const FONT_DIR = path.join(process.cwd(), "src/lib/certificates/fonts");
const FONTS = {
  regular: { file: path.join(FONT_DIR, "NotoSansDevanagari-Regular.ttf"), style: "Regular" },
  bold: { file: path.join(FONT_DIR, "NotoSansDevanagari-Bold.ttf"), style: "Bold" },
};

/** Pixels per em: 300 dpi or better for text up to 36 pt. */
const EM = 150;
/** How tall the digit 1 is in both font files, in ems. */
const ONE = 0.714;

/** A Nepali word or phrase. The font has no Latin letters, so those stay outside. */
export const NEPALI = /([\u0900-\u097f](?: *[\u0900-\u097f\u200c\u200d])*)/;

type Picture = { image: PDFImage; width: number; height: number; below: number };
type Part = string | Picture;

export type TextLine = {
  /** What is really printed: characters no font has become "?". */
  text: string;
  replacedCount: number;
  widthAt: (size: number) => number;
  draw: (page: PDFPage, at: { x: number; y: number; size: number; rotation?: number }) => void;
};

/** Sizes are in ems. `below` is how far the letters hang under the baseline. */
export async function shapeNepali(text: string, bold: boolean, color: RGB) {
  const { file, style } = bold ? FONTS.bold : FONTS.regular;
  const hex = [color.red, color.green, color.blue]
    .map((c) => Math.round(c * 255).toString(16).padStart(2, "0"))
    .join("");
  const render = (markup: string) =>
    sharp({
      text: {
        text: `<span foreground="#${hex}">${markup}</span>`,
        font: `Noto Sans Devanagari ${style} ${EM}`,
        fontfile: file,
        dpi: 72,
        rgba: true,
      },
    })
      .png()
      .toBuffer({ resolveWithObject: true });

  // sharp crops to the ink and does not say where the baseline was. A "1" stands
  // on it, so with one raised above every letter, the height left over is what
  // hangs below the line. (Same size on purpose: Pango lines up mixed sizes by
  // the top line of the Nepali letters.)
  const raised = 1.5 * EM;
  const [letters, withOne] = await Promise.all([
    render(text),
    render(`${text}<span rise="${raised * 1024}">1</span>`),
  ]);
  return {
    png: letters.data,
    width: letters.info.width / EM,
    height: letters.info.height / EM,
    below: (withOne.info.height - raised) / EM - ONE,
  };
}

async function nepaliPicture(doc: PDFDocument, text: string, bold: boolean, color: RGB): Promise<Picture> {
  const { png, ...size } = await shapeNepali(text, bold, color);
  return { image: await doc.embedPng(png), ...size };
}

export async function layoutLine(
  doc: PDFDocument,
  raw: string,
  style: { font: PDFFont; bold?: boolean; color: RGB },
): Promise<TextLine> {
  const parts: Part[] = [];
  let text = "";
  let replacedCount = 0;

  for (const [i, piece] of raw.split(NEPALI).entries()) {
    if (!piece) continue;
    // split() puts what the pattern matched at the odd places.
    if (i % 2 === 1) {
      try {
        parts.push(await nepaliPicture(doc, piece, style.bold === true, style.color));
        text += piece;
        continue;
      } catch {
        // Falls through to "?": a certificate with a warning beats no certificate.
      }
    }
    let latin = "";
    for (const ch of piece) {
      const known = isWinAnsi(ch.codePointAt(0)!);
      latin += known ? ch : "?";
      if (!known) replacedCount++;
    }
    parts.push(latin);
    text += latin;
  }

  const partWidth = (part: Part, size: number) =>
    typeof part === "string" ? style.font.widthOfTextAtSize(part, size) : part.width * size;

  return {
    text,
    replacedCount,
    widthAt: (size) => parts.reduce((sum, part) => sum + partWidth(part, size), 0),
    draw(page, { x, y, size, rotation = 0 }) {
      const rotate = degrees(rotation);
      const cos = Math.cos((rotation * Math.PI) / 180);
      const sin = Math.sin((rotation * Math.PI) / 180);
      let along = 0;
      for (const part of parts) {
        if (typeof part === "string") {
          page.drawText(part, {
            x: x + along * cos,
            y: y + along * sin,
            size,
            font: style.font,
            color: style.color,
            rotate,
          });
        } else {
          const below = part.below * size;
          page.drawImage(part.image, {
            x: x + along * cos + below * sin,
            y: y + along * sin - below * cos,
            width: part.width * size,
            height: part.height * size,
            rotate,
          });
        }
        along += partWidth(part, size);
      }
    },
  };
}

export function hexToRgb(hex: string): RGB {
  const clean = hex.replace("#", "");
  return rgb(
    parseInt(clean.slice(0, 2), 16) / 255,
    parseInt(clean.slice(2, 4), 16) / 255,
    parseInt(clean.slice(4, 6), 16) / 255,
  );
}
