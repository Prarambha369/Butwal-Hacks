#!/usr/bin/env node
// Draws the share card of every indexable festival page: 1200x630 for Open
// Graph and 1200x1200 for the square crop Google asks for on Event markup.
//
//   node scripts/festival-cards.mjs      (npm run calendar:cards)
//
// Output is committed in calendar-site/public/festival-cards, so the calendar
// build does not need fonts. Run it again after adding a year or editing a
// name or date; a unit test fails when a card is missing.
//
// Everything on a card comes from the festival's own entry. Text is set by
// the fonts fontconfig finds on this machine: install DM Sans and Noto Sans
// Devanagari first, or point FONTCONFIG_FILE at a config that lists them.

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { build as esbuild } from "esbuild";
import sharp from "sharp";

const appDir = process.cwd();
const outDir = path.join(appDir, "calendar-site/public/festival-cards");
const bundled = path.join(appDir, ".festival-cards-meta.mjs");
await esbuild({
  entryPoints: [path.join(appDir, "src/lib/festivals.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: bundled,
  logLevel: "error",
});
const lib = await import(`${pathToFileURL(bundled).href}?t=${Date.now()}`);
fs.rmSync(bundled, { force: true });

// Light-theme tokens from src/app/globals.css.
const RED = "#FE0000";
const INK = "#1F1F1F";
const MUTED = "#666666";
const BASE = "#F7F7F8";
const BORDER = "#E5E5E5";
const LATIN = "DM Sans, sans-serif";
const NEPALI = "Noto Sans Devanagari, sans-serif";

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Greedy word wrap by character count; good enough for names of a few words. */
function wrap(text, max) {
  const lines = [];
  for (const word of text.split(" ")) {
    const last = lines[lines.length - 1];
    if (last !== undefined && `${last} ${word}`.length <= max) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

function card(f, width, height) {
  const square = width === height;
  const pad = 80;
  // Long names step down a size instead of running off the card.
  const size = f.nameEn.length > 34 ? 64 : f.nameEn.length > 20 ? 78 : 96;
  const lines = wrap(f.nameEn, Math.floor((width - pad * 2) / (size * 0.5)));
  const lineHeight = size * 1.12;
  const tradition = lib.TRADITION_META[f.tradition].en;
  const label = `${tradition}${f.publicHoliday ? "  ·  Public holiday" : ""}`.toUpperCase();
  const details = [lib.festivalBsLong(f), `${lib.festivalWeekday(f)}, ${lib.festivalAdLong(f)}`];

  // The block (label, name, Nepali name, dates) is centred between the top
  // bar and the footer.
  const block = 34 + 44 + lines.length * lineHeight + 78 + details.length * 50;
  let y = Math.round((height - 150 - block) / 2) + 40;
  const out = [];
  out.push(`<text x="${pad}" y="${y}" font-family="${LATIN}" font-size="26" font-weight="700" letter-spacing="3" fill="${RED}">${esc(label)}</text>`);
  y += 44;
  for (const line of lines) {
    y += lineHeight;
    out.push(`<text x="${pad}" y="${y - size * 0.2}" font-family="${LATIN}" font-size="${size}" font-weight="800" fill="${INK}">${esc(line)}</text>`);
  }
  y += 62;
  out.push(`<text x="${pad}" y="${y}" font-family="${NEPALI}" font-size="46" font-weight="500" fill="${MUTED}">${esc(f.nameNe)}</text>`);
  y += 28;
  for (const line of details) {
    y += 50;
    out.push(`<text x="${pad}" y="${y}" font-family="${LATIN}" font-size="34" font-weight="${line === details[0] ? 700 : 500}" fill="${line === details[0] ? INK : MUTED}">${esc(line)}</text>`);
  }

  const footer = height - 62;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="${BASE}"/>
  <rect width="${width}" height="${square ? 20 : 14}" fill="${RED}"/>
  ${out.join("\n  ")}
  <rect x="${pad}" y="${height - 132}" width="${width - pad * 2}" height="2" fill="${BORDER}"/>
  <text x="${pad + 76}" y="${footer}" font-family="${LATIN}" font-size="30" font-weight="700" fill="${INK}">Butwal Hacks</text>
  <text x="${width - pad}" y="${footer}" text-anchor="end" font-family="${LATIN}" font-size="26" font-weight="500" fill="${MUTED}">calendar.butwalhacks.com</text>
</svg>`;
}

const logo = await sharp(path.join(appDir, "public/icon-192.png")).resize(56, 56).toBuffer();
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const festivals = lib.ALL_FESTIVALS.filter(lib.isFestivalIndexable);
for (const f of festivals) {
  for (const [suffix, width, height] of [["", 1200, 630], ["-square", 1200, 1200]]) {
    await sharp(Buffer.from(card(f, width, height)))
      .composite([{ input: logo, left: 80, top: height - 62 - 40 }])
      // Flat colours and text: an indexed PNG is a fraction of the size.
      .png({ palette: true, colours: 64, compressionLevel: 9 })
      .toFile(path.join(outDir, `${f.slug}${suffix}.png`));
  }
}
console.log(`✔ ${festivals.length * 2} cards for ${festivals.length} festivals in ${path.relative(appDir, outDir)}`);
