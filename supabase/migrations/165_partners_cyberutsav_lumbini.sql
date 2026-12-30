-- Migration: 165_partners_cyberutsav_lumbini
-- Purpose: Put the CyberUtsav Lumbini sponsors (Prelint, WiFi Nepal, .ME,
-- Interview Cake, WBLab, iBerry) on the homepage "Supported by" strip and on
-- /partners. ElevenLabs sponsors it too and is already a partner (migration
-- 152), so it gets no second row.
--
-- Data only, additive and idempotent:
--   * `partners` has no unique key on name, so a row is inserted only when no
--     row with the same name (case-insensitive) exists; re-running is a no-op
--     and a row a maintainer already entered by hand is left alone.
--   * sort_order 990-995 puts them after the maintainer-ordered partners (Hack
--     Foundation ... Lumbini Lions, including Lumbini Province Police) and
--     ahead of the HackDay Butwal sponsors from migration 152 at 1000 and up.
--   * Prelint's href carries the reference Prelint asked for on this site. It
--     is what the logo links to, on the strip and on /partners, straight to
--     prelint.com.
--   * logo_url is the light file committed under my-app/public/partners/; dark
--     variants are picked from src/lib/partner-logos.ts (by link hostname).
--     iBerry has sent no logo or website, so its name is shown as text.
--   * Deliberately no profiles in src/lib/partner-profiles.ts: a profile would
--     make the strip and /partners link to our own page instead, and Prelint's
--     rules say the logo always links to prelint.com.
--
-- Maintainers can reorder, hide (is_active = false) or edit these rows from
-- /dashboard/maintainer/partners like any other.

INSERT INTO public.partners (name, logo_url, href, sort_order, is_active)
SELECT 'Prelint', '/partners/prelint.svg', 'https://prelint.com?ref=butwalhacks', 990, true
WHERE NOT EXISTS (
  SELECT 1 FROM public.partners p WHERE lower(btrim(p.name)) = 'prelint'
);

INSERT INTO public.partners (name, logo_url, href, sort_order, is_active)
SELECT 'WiFi Nepal', '/partners/wifi-nepal.webp', 'https://wifinepal.com.np', 991, true
WHERE NOT EXISTS (
  SELECT 1 FROM public.partners p WHERE lower(btrim(p.name)) = 'wifi nepal'
);

INSERT INTO public.partners (name, logo_url, href, sort_order, is_active)
SELECT '.ME', '/partners/dot-me.webp', 'https://domain.me', 992, true
WHERE NOT EXISTS (
  SELECT 1 FROM public.partners p WHERE lower(btrim(p.name)) = '.me'
);

INSERT INTO public.partners (name, logo_url, href, sort_order, is_active)
SELECT 'Interview Cake', '/partners/interview-cake.svg', 'https://www.interviewcake.com', 993, true
WHERE NOT EXISTS (
  SELECT 1 FROM public.partners p WHERE lower(btrim(p.name)) = 'interview cake'
);

INSERT INTO public.partners (name, logo_url, href, sort_order, is_active)
SELECT 'WBLab', '/partners/wblab.webp', 'https://wb.wiperspace.com', 994, true
WHERE NOT EXISTS (
  SELECT 1 FROM public.partners p WHERE lower(btrim(p.name)) = 'wblab'
);

INSERT INTO public.partners (name, logo_url, href, sort_order, is_active)
SELECT 'iBerry', NULL, NULL, 995, true
WHERE NOT EXISTS (
  SELECT 1 FROM public.partners p WHERE lower(btrim(p.name)) = 'iberry'
);
