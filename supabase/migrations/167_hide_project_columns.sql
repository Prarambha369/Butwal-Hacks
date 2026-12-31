-- =============================================================================
-- Migration 167: Hide three columns of projects from the public keys
--
-- rules_accepted_at, public_code_attested and github_meta can no longer be read
-- with the anon or authenticated key. A column REVOKE does nothing while a
-- table-wide SELECT grant exists (116), so the table grant goes first and every
-- other column is granted by name. Row policies, INSERT/UPDATE/DELETE grants and
-- service_role are unchanged.
--
-- NEW COLUMNS: a column added to projects from now on is hidden from these two
-- roles until its own migration runs
--   GRANT SELECT (column_name) ON public.projects TO anon, authenticated;
-- =============================================================================

REVOKE SELECT ON public.projects FROM anon, authenticated;

GRANT SELECT (
  id,
  team_id,
  event_id,
  profile_id,
  title,
  description,
  demo_url,
  github_url,
  cover_image,
  video_url,
  tech_stack,
  category,
  github_verified,
  prize_categories,
  ai_tools,
  hackathon_origin,
  created_at
) ON public.projects TO anon, authenticated;
