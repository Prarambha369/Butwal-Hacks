-- Migration: 162_profile_banner
-- A member's own banner picture, shown at the top of their public profile.
-- NULL means no banner. Written only by the server for the signed-in owner.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS banner_url TEXT;
