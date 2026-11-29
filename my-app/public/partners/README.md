# Partner logos

Official logos for the homepage "Supported by" strip and `/partners`. The
`partners` table decides who is listed; `src/lib/partner-logos.ts` maps each
row (by its link's hostname) to the files here. Files are the brands' own,
unedited: no redraws, no recolouring beyond picking the brand's own variant.

| File | Partner | Source | Theme handling |
|------|---------|--------|----------------|
| `hack-club.svg` | Hack Foundation (Hack Club) | https://assets.hackclub.com/icon-rounded.svg (Hack Club's asset CDN; the.hackfoundation.org uses the same assets) | Full-colour tile, same file in both themes |
| `github-invertocat-black.svg`, `github-invertocat-white.svg` | GitHub Education | https://brand.github.com/GitHub_Logos.zip (`SVG/GitHub_Invertocat_Black.svg`, `SVG/GitHub_Invertocat_White.svg`), linked from https://github.com/logos | Black on light, white on dark |
| `mlh-color.svg`, `mlh-white.svg` | Major League Hacking | https://static.mlh.io/brand-assets/logo/official/mlh-logo-color.svg and `.../mlh-logo-white.svg`, linked from https://www.mlh.com/brand-guidelines | Colour on light, white on dark |
| `jukebox.svg` | Jukebox | https://storage.jukeboxprint.com/s/images/jukebox-logo.svg (the logo in the jukeboxprint.com header) | Single magenta wordmark, legible on both |
| `lumbini-province-police.png` | Lumbini Province Police | https://lumbini.nepalpolice.gov.np/media/logo/logo_1.png (no SVG published) | Light plate behind it in dark mode |
| `tilottama-municipality.png` | Tilottama Municipality | `https://www.tilottamamun.gov.np/sites/tilottamamun.gov.np/files/styles/image_for_egov/public/Tilottama-logo909.png`, retrieved via the Wayback Machine snapshot of 2026-10-16 (`web.archive.org/web/20261016234300/https://www.tilottamamun.gov.np/`) because the site refused connections; no SVG published | Light plate behind it in dark mode |
| `lumbini-lions.png` | Lumbini Lions | https://www.lumbinilions.com.np/storage/c4ca4238a0b923820dcc509a6f75849b/logo/2026-09/lumbinilions-logo-1789543627.png (no SVG published; downscaled from 240 px to 128 px) | Same file in both themes |

Dark mode is the `.dark` class on `<html>`; the variant switch and the plate
are the `.bh-partner-logo-*` rules in `src/app/globals.css`.

Adding a partner: drop the official file here, add a row to the table above,
and add an entry keyed by the partner's hostname in `src/lib/partner-logos.ts`.
Partners without an entry fall back to the Cloudinary or `logo_url` logo set
in the maintainer dashboard.

## HackDay Butwal sponsor logos

Copied from the HackDay Butwal site (repo `Prarambha369/hackday`, `public/sponsors/`, as used on
https://hackday.butwalhacks.com), resized to 256 px square WebP (`magick -resize 256x256 -quality 82`).
`google-gemini.svg` is the HackDay copy of Google's Gemini wordmark, unchanged except for a dropped
CSS class; its text uses `currentColor`, so it sits on a light plate in dark mode. These are mapped
to partners in `src/lib/partner-profiles.ts`, not in `partner-logos.ts`.

| File | Partner |
|------|---------|
| `google-gemini.svg` | Google Gemini |
| `ican-education.webp` | iCAN Education Services |
| `al-qayyoom-biryani.webp` | Al Qayyoom Biryani |
| `al-habibi.webp` | Al-Habibi |
| `singapore-beverages.webp` | Singapore Beverages Nepal |
| `lumbini-world-school.webp` | Lumbini World School |
| `notion.webp` | Notion |
| `xyz.webp` | gen.xyz |
| `friends-cinemas.webp` | Friends Cinemas |
| `nayan-eye-care.webp` | Nayan Eye Care Center |
| `bhoj-deals.webp` | Bhoj Deals |
| `36-riverside.webp` | 36 Riverside |
| `gdg-kathmandu.webp` | Google Developer Groups Kathmandu |
| `csit-rupandehi.webp` | CSIT Association of Nepal, Rupandehi |
| `csit-bmc.webp` | CSIT Association of BMC |

## Prize partner logo

| File | Partner | Source |
|------|---------|--------|
| `elevenlabs.webp` | ElevenLabs | https://elevenlabs.io/icon.svg (the official site icon), rendered to 256 px lossless WebP |
