# Partner logos

Official logos for the homepage "Supported by" strip, `/partners` and each
`/partners/<slug>` page. The `partners` table decides who is listed;
`src/lib/partner-logos.ts` (by link hostname) and `src/lib/partner-profiles.ts`
(by profile) map each partner to the files here.

Rules:

- Files are the brands' own: no redraws, no invented logos, no recolouring
  beyond the brand's own light/dark variants.
- Vector first. SVGs are passed through SVGO 3.3.2 (`multipass`,
  `preset-default` keeping `viewBox`, `removeScriptElement`, `removeXlink`,
  `removeAttrs` for `on*` handlers, `removeDimensions`). None contains a
  script, event handler, external reference or embedded raster; a unit test
  (`partner-profiles.test.ts`) enforces that.
- Where a partner publishes no SVG, the best available raster is kept as WebP
  at 2x its display size or more, on a theme-safe tile (`plate`).

Theme handling: dark mode is the `.dark` class on `<html>` (set before paint
by the theme init script, which follows `prefers-color-scheme` unless the
visitor picked a theme). `PartnerLogoImage` renders both variants with fixed
width/height attributes and `.bh-partner-logo-light` / `-dark` in
`src/app/globals.css` show one per theme, so there is no layout shift. `plate`
puts a light rounded tile behind the logo in dark mode.
`logoDisplayHeight()` gives wide wordmarks less height than square marks so
logos look the same size side by side, and never goes below a brand's own
minimum (`minHeight`, e.g. Prelint's 24 px).

## Vector logos

| File | Partner | Source | Light / dark |
|------|---------|--------|--------------|
| `hack-club.svg` | Hack Foundation (Hack Club) | https://assets.hackclub.com/icon-rounded.svg (Hack Club's asset CDN; the.hackfoundation.org uses the same assets) | Full-colour tile, same file in both |
| `github-invertocat-black.svg`, `github-invertocat-white.svg` | GitHub Education | https://brand.github.com/GitHub_Logos.zip (`SVG/GitHub_Invertocat_Black.svg`, `SVG/GitHub_Invertocat_White.svg`), linked from https://github.com/logos | Black / white |
| `mlh-color.svg`, `mlh-white.svg` | Major League Hacking | https://static.mlh.io/brand-assets/logo/official/mlh-logo-color.svg and `.../mlh-logo-white.svg`, linked from https://www.mlh.com/brand-guidelines | Colour / white |
| `jukebox.svg` | Jukebox | https://storage.jukeboxprint.com/s/images/jukebox-logo.svg (the jukeboxprint.com header logo) | Single magenta wordmark, legible on both |
| `google-gemini.svg`, `google-gemini-dark.svg` | Google Gemini | Google's Gemini wordmark as used on the HackDay site (`Prarambha369/hackday` `public/sponsors/google-gemini.svg`); the original's text is `currentColor`, i.e. Google draws it in the surrounding text colour. Light file fixes that colour to `#1f1f1f`, dark file to `#fff`; the spark keeps its gradient | Dark text / white text |
| `elevenlabs-black.svg`, `elevenlabs-white.svg` | ElevenLabs | Brand page https://elevenlabs.io/brand: `elevenlabs-logo-black.svg` and `elevenlabs-logo-white.svg` (`11labs-nonprd-15f22c1d.s3.eu-west-3.amazonaws.com/0b9cd3e1-…/`) | Black / white |
| `notion.svg`, `notion-white.svg` | Notion | Notion's logo kit `notion-logos-2024.zip` (download on the official Logos page of the Notion Brand Guidelines, https://notion.notion.site/Logos-6331ef1fc18241f8bae8a4b923b05ce4): `SVG/notion-logo-lockup-main.svg` and `SVG/notion-logo-lockup-mono-white.svg`. The guidelines provide "Mono variants of the logo … in pure black and pure white" and forbid an inverted logo, so dark mode uses their Mono White file rather than a recoloured copy | Main lockup / Mono White lockup |
| `gdg-black.svg`, `gdg-white.svg` | Google Developer Groups Kathmandu | Chapter lockup built from the official GDG lockup `gdg-logo-dark_dLx9sfU.svg` on https://gdg.community.dev/gdg-kathmandu/: its bracket mark (the four coloured capsules and their white separators) is copied unchanged, and the "Google Developer Groups" text is replaced by "GDG Kathmandu" outlined from DM Sans (the site font, OFL) at the official lockup's cap height (161/300), baseline (233/300) and mark-to-text gap. Outlined because text in an SVG drawn through `<img>` cannot load web fonts. Not traced from the raster chapter logo | Black text / white text; bracket identical in both |
| `prelint.svg`, `prelint-white.svg` | Prelint | https://prelint.com/brand/prelint-logo.svg and `https://prelint.com/brand/prelint-logo-white.svg`, linked from Prelint's brand files | Navy lockup / white lockup |
| `interview-cake.svg`, `interview-cake-white.svg` | Interview Cake | https://www.interviewcake.com/assets (their own colour and white files, as supplied, not passed through SVGO) | Colour / white |

## Rasters: needs an official SVG from the partner

| File | Partner | Source | Notes |
|------|---------|--------|-------|
| `lumbini-province-police.webp` | Lumbini Province Police | https://lumbini.nepalpolice.gov.np/media/logo/logo_1.png | Government emblem already approved on the site; lossless WebP, light plate in dark mode |
| `tilottama-municipality.webp` | Tilottama Municipality | `https://www.tilottamamun.gov.np/sites/tilottamamun.gov.np/files/styles/image_for_egov/public/Tilottama-logo909.png` via the Wayback Machine snapshot of 2026-10-16 | Government emblem already approved on the site; lossless WebP, plate |
| `lumbini-lions.webp` | Lumbini Lions | https://www.lumbinilions.com.np/storage/c4ca4238a0b923820dcc509a6f75849b/logo/2026-09/lumbinilions-logo-1789543627.png (128 px) | Lossless WebP, plate |
| `ican-education.webp` | iCAN Education Services | HackDay site, `public/sponsors/` (256 px WebP) | plate |
| `al-qayyoom-biryani.webp` | Al Qayyoom Biryani | as above | plate |
| `al-habibi.webp` | Al-Habibi | as above | plate |
| `singapore-beverages.webp` | Singapore Beverages Nepal | as above | plate |
| `lumbini-world-school.webp` | Lumbini World School | as above | plate |
| `xyz.webp` | gen.xyz | as above (the ".xyz" sticker). gen.xyz refuses automated requests; the registry's site https://xyz.xyz publishes only a white "XYZ" wordmark (`/assets/images/xyz-xyz-logo.svg`), not the .xyz mark | plate |
| `friends-cinemas.webp` | Friends Cinemas | as above | plate |
| `nayan-eye-care.webp` | Nayan Eye Care Center | as above | plate |
| `bhoj-deals.webp` | Bhoj Deals | as above | plate |
| `36-riverside.webp` | 36 Riverside | as above | plate |
| `csit-rupandehi.webp` | CSIT Association of Nepal, Rupandehi | as above | plate |
| `csit-bmc.webp` | CSIT Association of BMC | as above | plate |
| `wifi-nepal.webp` | WiFi Nepal | Their own website, https://wifinepal.com.np | Red lockup, legible on both |
| `dot-me.webp` | .ME | File sent by .ME by email, 30 December 2026 | Full-colour disc, same file in both |
| `wblab.webp` | WBLab | Their own website, https://wb.wiperspace.com | plate |
| `iberry.webp` | iBerry | Sent by the owner, 30 December 2026 (172 px wide, never drawn wider) | plate |

Adding a partner: drop the official file here, add a row above, and map it in
`partner-logos.ts` (Supported by partners, by hostname) or
`partner-profiles.ts` (everyone with a profile page).
