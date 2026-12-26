-- Migration: 157_profiles_start_private
-- Purpose: a new member's profile is private until they switch it to public
--   (setProfileListed in my-app/src/lib/actions/profile.ts). Existing rows keep
--   their value; making them private is a separate, manual step.

ALTER TABLE public.profiles ALTER COLUMN is_listed SET DEFAULT false;
