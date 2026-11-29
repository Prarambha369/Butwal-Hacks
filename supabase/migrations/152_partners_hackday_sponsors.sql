-- Migration: 152_partners_hackday_sponsors
-- Purpose: Put the HackDay Butwal sponsors (hackday.butwalhacks.com,
-- repo Prarambha369/hackday src/data/sponsors.ts) and its prize partner
-- ElevenLabs (src/data/prizes.ts) on the homepage "Supported by" strip.
--
-- Data only, additive and idempotent:
--   * `partners` has no unique key on name or slug, so ON CONFLICT has nothing
--     to target, and adding a unique index here could fail on rows a
--     maintainer already entered twice. Each row is inserted only when no row
--     with the same name (case-insensitive) exists, so re-running is a no-op
--     and a sponsor a maintainer already added by hand is left alone.
--   * sort_order starts at 1000, after the existing maintainer-ordered
--     partners (Hack Foundation ... Lumbini Lions, including Lumbini Province
--     Police as a collaborator), and follows the HackDay tier order.
--   * logo_url points at files committed under my-app/public/partners/; the
--     strip and /partners also map these rows to src/lib/partner-profiles.ts
--     by name, which links each logo to its /partners/<slug> page.
--   * href is set only where the partner's site is confirmed; NULL otherwise.
--
-- Maintainers can reorder, hide (is_active = false) or edit these rows from
-- /dashboard/maintainer/partners like any other.

INSERT INTO public.partners (name, logo_url, href, sort_order, is_active)
SELECT v.name, v.logo_url, v.href, v.sort_order, true
FROM (VALUES
  ('Google Gemini',                        '/partners/google-gemini.svg',        'https://gemini.google.com/', 1000),
  ('iCAN Education Services',              '/partners/ican-education.webp',      NULL,                          1010),
  ('Al Qayyoom Biryani',                   '/partners/al-qayyoom-biryani.webp',  NULL,                          1020),
  ('Al-Habibi',                            '/partners/al-habibi.webp',           NULL,                          1030),
  ('Singapore Beverages Nepal',            '/partners/singapore-beverages.webp', NULL,                          1040),
  ('Lumbini World School',                 '/partners/lumbini-world-school.webp',NULL,                          1050),
  ('Notion',                               '/partners/notion.webp',              'https://www.notion.com/',     1060),
  ('gen.xyz',                              '/partners/xyz.webp',                 'https://gen.xyz/',            1070),
  ('Friends Cinemas',                      '/partners/friends-cinemas.webp',     NULL,                          1080),
  ('Nayan Eye Care Center',                '/partners/nayan-eye-care.webp',      NULL,                          1090),
  ('Bhoj Deals',                           '/partners/bhoj-deals.webp',          NULL,                          1100),
  ('36 Riverside',                         '/partners/36-riverside.webp',        NULL,                          1110),
  ('Google Developer Groups Kathmandu',    '/partners/gdg-kathmandu.webp',       NULL,                          1120),
  ('CSIT Association of Nepal, Rupandehi', '/partners/csit-rupandehi.webp',      NULL,                          1130),
  ('CSIT Association of BMC',              '/partners/csit-bmc.webp',            NULL,                          1140),
  ('ElevenLabs',                           '/partners/elevenlabs.webp',          'https://elevenlabs.io/',      1150)
) AS v(name, logo_url, href, sort_order)
WHERE NOT EXISTS (
  SELECT 1 FROM public.partners p WHERE lower(btrim(p.name)) = lower(v.name)
);
