-- Migration: 153_partners_vector_logos
-- Purpose: Point three partner rows from migration 152 at the official SVG
-- logos that replaced their rasters in my-app/public/partners/. The old
-- .webp files are deleted, so leaving logo_url as it was would 404 wherever
-- logo_url is the fallback (the site normally draws these from
-- src/lib/partner-profiles.ts, which already uses the SVGs).
--
-- Data only and idempotent: a row is changed only while it still holds the
-- path migration 152 wrote, so a logo a maintainer has since replaced from
-- /dashboard/maintainer/partners is left alone, and re-running is a no-op.
-- The light-mode file is stored; the dark variant is picked by the app.

UPDATE public.partners SET logo_url = '/partners/notion.svg'
  WHERE logo_url = '/partners/notion.webp';
UPDATE public.partners SET logo_url = '/partners/gdg-black.svg'
  WHERE logo_url = '/partners/gdg-kathmandu.webp';
UPDATE public.partners SET logo_url = '/partners/elevenlabs-black.svg'
  WHERE logo_url = '/partners/elevenlabs.webp';
