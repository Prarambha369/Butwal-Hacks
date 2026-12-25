-- Migration: 156_quotes_without_a_profile
-- Purpose: quotes from guests have no profile (see 112), but
--   event_reviews.profile_id was still NOT NULL, so every one was refused.

ALTER TABLE public.event_reviews ALTER COLUMN profile_id DROP NOT NULL;
