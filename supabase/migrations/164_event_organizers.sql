-- Migration: 164_event_organizers
-- Co-organizers of an event. events.organizer_id stays the main organizer and
-- is not copied here. Read and written only by the server (service role).

CREATE TABLE IF NOT EXISTS public.event_organizers (
  event_id   UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  added_by   UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (event_id, profile_id)
);

CREATE INDEX IF NOT EXISTS idx_event_organizers_profile_id ON public.event_organizers (profile_id);

ALTER TABLE public.event_organizers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.event_organizers FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE public.event_organizers TO service_role;
