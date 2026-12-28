-- Migration: 158_partners_prelint
-- Purpose: Put Prelint (https://prelint.com), a CyberUtsav Lumbini sponsor, on
-- the homepage "Supported by" strip and on /partners.
--
-- Data only, additive and idempotent:
--   * `partners` has no unique key on name, so the row is inserted only when no
--     row with the same name (case-insensitive) exists; re-running is a no-op
--     and a row a maintainer already entered by hand is left alone.
--   * sort_order 990 puts it after the maintainer-ordered partners (Hack
--     Foundation ... Lumbini Lions, including Lumbini Province Police) and
--     ahead of the HackDay Butwal sponsors from migration 152 at 1000 and up.
--   * href carries the reference Prelint asked for on this site. It is what
--     the logo links to, on the strip and on /partners, straight to prelint.com.
--   * logo_url is the light file committed under my-app/public/partners/; the
--     dark variant is picked from src/lib/partner-logos.ts (prelint.com).
--   * Deliberately no profile in src/lib/partner-profiles.ts: a profile would
--     make the strip and /partners link to our own page instead, and Prelint's
--     rules say the logo always links to prelint.com.
--
-- Maintainers can reorder, hide (is_active = false) or edit this row from
-- /dashboard/maintainer/partners like any other.

INSERT INTO public.partners (name, logo_url, href, sort_order, is_active)
SELECT 'Prelint', '/partners/prelint.svg', 'https://prelint.com?ref=butwalhacks', 990, true
WHERE NOT EXISTS (
  SELECT 1 FROM public.partners p WHERE lower(btrim(p.name)) = 'prelint'
);
