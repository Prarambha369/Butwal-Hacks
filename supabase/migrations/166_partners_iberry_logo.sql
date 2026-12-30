-- Migration: 166_partners_iberry_logo
-- Purpose: Give iBerry (added without a logo in migration 165) its logo,
-- committed under my-app/public/partners/. Its size and dark-mode plate are in
-- src/lib/partner-logos.ts, matched on this path because iBerry has no website.
--
-- Data only and idempotent: a logo a maintainer already set is left alone.

UPDATE public.partners
SET logo_url = '/partners/iberry.webp'
WHERE lower(btrim(name)) = 'iberry' AND logo_url IS NULL;
