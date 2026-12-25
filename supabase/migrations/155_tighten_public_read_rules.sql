-- Tighten what the public key can read.
--
-- The app signs people in with Auth0 and reads these tables on the server with
-- the service role after checking the session, so the anon and authenticated
-- roles do not need them. (authenticated is a Supabase Auth session, which the
-- app never creates.) REVOKE on a table also removes its column grants.

REVOKE SELECT ON
  public.profiles,
  public.event_registrations,
  public.team_messages,
  public.team_invites,
  public.tasks,
  public.audit_logs
FROM anon, authenticated;

DROP POLICY IF EXISTS profiles_select_public ON public.profiles;
DROP POLICY IF EXISTS event_registrations_select_public ON public.event_registrations;
DROP POLICY IF EXISTS team_messages_select_public ON public.team_messages;
DROP POLICY IF EXISTS team_invites_select_public ON public.team_invites;
DROP POLICY IF EXISTS tasks_select_public ON public.tasks;
DROP POLICY IF EXISTS audit_logs_select_public ON public.audit_logs;

-- Events: published rows only, and only the columns read with the public key
-- (the keep-alive check and the assistant's upcoming-events lookup).
REVOKE SELECT ON public.events FROM anon, authenticated;
GRANT SELECT (id, slug, title, start_date, end_date, location, is_published)
  ON public.events TO anon, authenticated;

DROP POLICY IF EXISTS events_select_public ON public.events;
CREATE POLICY events_select_public ON public.events
  FOR SELECT TO anon, authenticated USING (is_published);
