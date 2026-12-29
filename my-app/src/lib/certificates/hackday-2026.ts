import fs from "node:fs";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, type PDFFont, type PDFPage, type RGB } from "pdf-lib";
import QRCode from "qrcode";
import { hexToRgb, layoutLine } from "./text-line";

/**
 * Fixed-layout PDF renderer for the approved HackDay Butwal 2026 certificate.
 *
 * Positions and font sizes come directly from the approved 1280x905 CSS design,
 * scaled to PDF points (`PX = pageWidth / 1280`). Everything static (borders,
 * motifs, partner logos, body lines 2-5, labels, mascot seal) lives in the
 * blank vector PDFs in `./assets/`.
 */

const DESIGN_WIDTH_PX = 1280;
const NAME_MAX_WIDTH_PX = 680;
const BODY_MAX_WIDTH_PX = 1040;
const INK_HEX = "#0b0b0b";

const CERT_DIR = path.join(process.cwd(), "src/lib/certificates");
const ASSETS_DIR = path.join(CERT_DIR, "assets");
const FONTS_DIR = path.join(CERT_DIR, "fonts");

const ELEVENLABS_AWARDS = new Set([
  "1st Prize",
  "Best Project Built with ElevenLabs",
]);

const assetCache = new Map<string, Uint8Array>();

function loadCached(filePath: string): Uint8Array {
  const cached = assetCache.get(filePath);
  if (cached) return cached;
  const bytes = new Uint8Array(fs.readFileSync(filePath));
  assetCache.set(filePath, bytes);
  return bytes;
}

export type Hackday2026Background = "bg-standard.pdf" | "bg-elevenlabs.pdf";

export type HackdayLeadPart = {
  text: string;
  bold: boolean;
};

export type Hackday2026Copy = {
  title: "CERTIFICATE OF PARTICIPATION" | "CERTIFICATE OF ACHIEVEMENT";
  leadParts: HackdayLeadPart[];
};

export type Hackday2026Input = {
  fullName: string;
  teamName?: string | null;
  award?: string | null;
  certificateNumber: string;
  issueDate: string;
  verifyUrl: string;
};

export type Hackday2026Result = {
  bytes: Uint8Array;
  warnings: string[];
  background: Hackday2026Background;
  title: Hackday2026Copy["title"];
  nameLine: string;
  issueDateText: string;
  nameFontSizePx: number;
};

export function isElevenLabsAward(award?: string | null): boolean {
  const cleaned = award?.trim();
  return Boolean(cleaned && ELEVENLABS_AWARDS.has(cleaned));
}

export function selectHackdayBackground(award?: string | null): Hackday2026Background {
  return isElevenLabsAward(award) ? "bg-elevenlabs.pdf" : "bg-standard.pdf";
}

export function formatHackdayTeam(teamName?: string | null): string {
  const cleaned = teamName?.trim() ?? "";
  if (!cleaned) return "";
  return /^team\s+/i.test(cleaned) ? cleaned : `Team ${cleaned}`;
}

export function formatHackdayNameLine(fullName: string, teamName?: string | null): string {
  const name = fullName.trim();
  const team = formatHackdayTeam(teamName);
  return team ? `${name} - ${team}` : name;
}

export function formatHackdayIssueDate(issueDate: string): string {
  const parsed = new Date(issueDate);
  if (Number.isNaN(parsed.getTime())) return issueDate.trim();
  return parsed.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "Asia/Kathmandu",
  });
}

export function getHackdayCopy(award?: string | null): Hackday2026Copy {
  const cleanedAward = award?.trim() ?? "";
  if (!cleanedAward) {
    return {
      title: "CERTIFICATE OF PARTICIPATION",
      leadParts: [
        { text: "has been a very competitive participant at ", bold: false },
        { text: "HackDay Butwal", bold: true },
        { text: ", a one-day web-based", bold: false },
      ],
    };
  }
  return {
    title: "CERTIFICATE OF ACHIEVEMENT",
    leadParts: [
      { text: "has won ", bold: false },
      { text: cleanedAward, bold: true },
      { text: " at ", bold: false },
      { text: "HackDay Butwal", bold: true },
      { text: ", a one-day web-based", bold: false },
    ],
  };
}

function cssBaselineFromTop(topPx: number, fontSizePx: number, lineHeightPx: number, ascentRatio: number, contentHeightRatio: number): number {
  const halfLeading = (lineHeightPx - contentHeightRatio * fontSizePx) / 2;
  return topPx + halfLeading + ascentRatio * fontSizePx;
}

function measureTracked(text: string, font: PDFFont, size: number, letterSpacing: number): number {
  const chars = [...text];
  if (chars.length === 0) return 0;
  let total = 0;
  for (let i = 0; i < chars.length; i++) {
    total += font.widthOfTextAtSize(chars[i], size);
    if (i < chars.length - 1) total += letterSpacing;
  }
  return total;
}

function drawTracked(
  page: PDFPage,
  text: string,
  options: { x: number; y: number; size: number; font: PDFFont; color: RGB; letterSpacing: number },
): void {
  const chars = [...text];
  let cursor = options.x;
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    page.drawText(ch, {
      x: cursor,
      y: options.y,
      size: options.size,
      font: options.font,
      color: options.color,
    });
    cursor += options.font.widthOfTextAtSize(ch, options.size);
    if (i < chars.length - 1) cursor += options.letterSpacing;
  }
}

const HAS_DEVANAGARI = /[\u0900-\u097f]/;

export async function renderHackday2026Certificate(
  input: Hackday2026Input,
): Promise<Hackday2026Result> {
  const warnings: string[] = [];
  const background = selectHackdayBackground(input.award);
  const copy = getHackdayCopy(input.award);
  const nameLine = formatHackdayNameLine(input.fullName, input.teamName);
  const issueDateText = formatHackdayIssueDate(input.issueDate);
  const certNumber = input.certificateNumber.trim();

  const doc = await PDFDocument.load(loadCached(path.join(ASSETS_DIR, background)));
  doc.registerFontkit(fontkit);
  doc.setTitle(`${copy.title} — ${nameLine}`);
  doc.setProducer("Butwal Hacks");
  doc.setCreator("Butwal Hacks certificate renderer");

  const page = doc.getPages()[0];
  const { width: pageW, height: pageH } = page.getSize();
  const px = pageW / DESIGN_WIDTH_PX;
  const yFromTop = (cssY: number) => pageH - cssY * px;
  const ink = hexToRgb(INK_HEX);

  const [golos400, golos700, golos800, handlee] = await Promise.all([
    doc.embedFont(loadCached(path.join(FONTS_DIR, "GolosText-wght-400.ttf")), { subset: true }),
    doc.embedFont(loadCached(path.join(FONTS_DIR, "GolosText-wght-700.ttf")), { subset: true }),
    doc.embedFont(loadCached(path.join(FONTS_DIR, "GolosText-wght-800.ttf")), { subset: true }),
    doc.embedFont(loadCached(path.join(FONTS_DIR, "Handlee.ttf")), { subset: true }),
  ]);

  // ── 1. Title (Golos Text 800, 28.5px, letter-spacing 2.6px, top 226px) ───
  const titleSizePx = 28.5;
  const titleSize = titleSizePx * px;
  const titleTrack = 2.6 * px;
  const titleW = measureTracked(copy.title, golos800, titleSize, titleTrack);
  const titleBaselinePx = cssBaselineFromTop(226, titleSizePx, 1.2 * titleSizePx, 0.98, 1.2);
  drawTracked(page, copy.title, {
    x: (pageW - titleW) / 2,
    y: yFromTop(titleBaselinePx),
    size: titleSize,
    font: golos800,
    color: ink,
    letterSpacing: titleTrack,
  });

  // ── 2. Name line (Handlee 46px/58px, top 352px, shrink to 680px wide) ────
  let nameFontSizePx = 46;
  const nameBaselinePx = cssBaselineFromTop(352, 46, 58, 0.934, 1.335);
  if (nameLine) {
    const laidName = await layoutLine(doc, nameLine, {
      font: handlee,
      bold: false,
      color: ink,
    });
    if (laidName.replacedCount > 0) {
      warnings.push(
        `field Name: ${laidName.replacedCount} character(s) the PDF fonts cannot render, printed with ? in their place`,
      );
    }
    const baseSize = nameFontSizePx * px;
    const baseWidth = laidName.widthAt(baseSize);
    const maxNameWidth = NAME_MAX_WIDTH_PX * px;
    if (baseWidth > maxNameWidth && baseWidth > 0) {
      nameFontSizePx = 46 * (maxNameWidth / baseWidth);
    }
    const usedSize = nameFontSizePx * px;
    const usedWidth = laidName.widthAt(usedSize);
    laidName.draw(page, {
      x: (pageW - usedWidth) / 2,
      y: yFromTop(nameBaselinePx),
      size: usedSize,
    });
  }

  // ── 3. First body line (Golos 400/700, 21.5px/36px, tracking 0.35px) ─────
  let bodySizePx = 21.5;
  const bodyTrackPx = 0.35;
  const bodyBaselinePx = cssBaselineFromTop(440, 21.5, 36, 0.98, 1.2);
  const bodyParts = await Promise.all(
    copy.leadParts.map(async (part) => {
      const font = part.bold ? golos700 : golos400;
      const hasDevanagari = HAS_DEVANAGARI.test(part.text);
      if (hasDevanagari) {
        const laid = await layoutLine(doc, part.text, {
          font,
          bold: part.bold,
          color: ink,
        });
        if (laid.replacedCount > 0) {
          warnings.push(
            `field Award: ${laid.replacedCount} character(s) the PDF fonts cannot render, printed with ? in their place`,
          );
        }
        return { kind: "line" as const, laid, font };
      }
      return { kind: "tracked" as const, text: part.text, font };
    }),
  );

  const measureBody = (sizePx: number): number => {
    const size = sizePx * px;
    const track = bodyTrackPx * px;
    let total = 0;
    for (let i = 0; i < bodyParts.length; i++) {
      const part = bodyParts[i];
      if (part.kind === "line") {
        total += part.laid.widthAt(size);
      } else {
        total += measureTracked(part.text, part.font, size, track);
        if (i < bodyParts.length - 1 && part.text.length > 0) {
          total += track;
        }
      }
    }
    return total;
  };

  const baseBodyW = measureBody(bodySizePx);
  const maxBodyW = BODY_MAX_WIDTH_PX * px;
  if (baseBodyW > maxBodyW && baseBodyW > 0) {
    bodySizePx = bodySizePx * (maxBodyW / baseBodyW);
  }
  const usedBodySize = bodySizePx * px;
  const usedBodyTrack = bodyTrackPx * px;
  const usedBodyW = measureBody(bodySizePx);
  let cursorX = (pageW - usedBodyW) / 2;
  const bodyY = yFromTop(bodyBaselinePx);
  for (let i = 0; i < bodyParts.length; i++) {
    const part = bodyParts[i];
    if (part.kind === "line") {
      part.laid.draw(page, { x: cursorX, y: bodyY, size: usedBodySize });
      cursorX += part.laid.widthAt(usedBodySize);
    } else {
      drawTracked(page, part.text, {
        x: cursorX,
        y: bodyY,
        size: usedBodySize,
        font: part.font,
        color: ink,
        letterSpacing: usedBodyTrack,
      });
      cursorX += measureTracked(part.text, part.font, usedBodySize, usedBodyTrack);
      if (i < bodyParts.length - 1 && part.text.length > 0) {
        cursorX += usedBodyTrack;
      }
    }
  }

  // ── 4. Certificate ID (left 908px, line 2 under top 703px / 17px lh) ─────
  const metaSizePx = 16;
  const metaSize = metaSizePx * px;
  const metaX = 908 * px;
  const certIdBaselinePx = cssBaselineFromTop(720, metaSizePx, 17, 0.98, 1.2);
  if (certNumber) {
    drawTracked(page, certNumber, {
      x: metaX,
      y: yFromTop(certIdBaselinePx),
      size: metaSize,
      font: golos700,
      color: ink,
      letterSpacing: 0.5 * px,
    });
  }

  // ── 5. Issue date (left 908px, line 4 under top 703px + 7px spacer) ──────
  const issueDateBaselinePx = cssBaselineFromTop(762, metaSizePx, 17, 0.98, 1.2);
  if (issueDateText) {
    page.drawText(issueDateText, {
      x: metaX,
      y: yFromTop(issueDateBaselinePx),
      size: metaSize,
      font: golos700,
      color: ink,
    });
  }

  // ── 6. QR code (left 800px, top 706px, 92x92px, margin 0) ────────────────
  if (input.verifyUrl) {
    try {
      const qrPng = await QRCode.toBuffer(input.verifyUrl, {
        type: "png",
        margin: 0,
        width: 384,
        color: { dark: "#000000", light: "#ffffff" },
      });
      const qrImage = await doc.embedPng(new Uint8Array(qrPng));
      const side = 92 * px;
      page.drawImage(qrImage, {
        x: 800 * px,
        y: yFromTop(706 + 92),
        width: side,
        height: side,
      });
    } catch (err) {
      warnings.push(
        `QR code could not be generated (${err instanceof Error ? err.message : "unknown error"})`,
      );
    }
  }

  const bytes = await doc.save();
  return {
    bytes,
    warnings,
    background,
    title: copy.title,
    nameLine,
    issueDateText,
    nameFontSizePx,
  };
}

/**
 * The same layout for the on-screen preview on `/verify/[id]`, in the 1280x905
 * design pixels. No artwork is loaded and nothing is saved, so it is cheap
 * enough to run on each visit.
 */
export async function layoutHackday2026Preview(input: Omit<Hackday2026Input, "verifyUrl">) {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const [golos400, golos700, golos800, handlee] = await Promise.all(
    ["GolosText-wght-400", "GolosText-wght-700", "GolosText-wght-800", "Handlee"].map((name) =>
      doc.embedFont(loadCached(path.join(FONTS_DIR, `${name}.ttf`))),
    ),
  );
  const ink = hexToRgb(INK_HEX);
  const copy = getHackdayCopy(input.award);

  const name = await layoutLine(doc, formatHackdayNameLine(input.fullName, input.teamName), {
    font: handlee,
    color: ink,
  });
  const nameScale = Math.min(1, NAME_MAX_WIDTH_PX / (name.widthAt(46) || 1));

  let bodyWidth = 0;
  for (const [i, part] of copy.leadParts.entries()) {
    const font = part.bold ? golos700 : golos400;
    if (HAS_DEVANAGARI.test(part.text)) {
      bodyWidth += (await layoutLine(doc, part.text, { font, bold: part.bold, color: ink })).widthAt(21.5);
    } else {
      bodyWidth += measureTracked(part.text, font, 21.5, 0.35);
      if (i < copy.leadParts.length - 1) bodyWidth += 0.35;
    }
  }
  const bodyScale = Math.min(1, BODY_MAX_WIDTH_PX / bodyWidth);

  return {
    background: selectHackdayBackground(input.award),
    ink: INK_HEX,
    title: {
      text: copy.title,
      width: measureTracked(copy.title, golos800, 28.5, 2.6),
      y: cssBaselineFromTop(226, 28.5, 1.2 * 28.5, 0.98, 1.2),
    },
    name: {
      text: name.text,
      size: 46 * nameScale,
      width: name.widthAt(46) * nameScale,
      y: cssBaselineFromTop(352, 46, 58, 0.934, 1.335),
    },
    body: {
      parts: copy.leadParts,
      size: 21.5 * bodyScale,
      width: bodyWidth * bodyScale,
      y: cssBaselineFromTop(440, 21.5, 36, 0.98, 1.2),
    },
    certNumber: { text: input.certificateNumber.trim(), y: cssBaselineFromTop(720, 16, 17, 0.98, 1.2) },
    issueDate: { text: formatHackdayIssueDate(input.issueDate), y: cssBaselineFromTop(762, 16, 17, 0.98, 1.2) },
  };
}
