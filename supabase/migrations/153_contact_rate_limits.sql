-- 153: rate limit for the public contact form.
--
-- The contact form on the static site posts to the `contact` Edge Function
-- (supabase/functions/contact). Without a server of our own there is no Redis
-- limiter in front of it, so it counts submissions here instead.
--
-- Only a salted SHA-256 of the caller's IP is stored, never the IP and never
-- the message. Rows older than a day are pruned on every call. The table has
-- RLS on and no policies, and the function is executable by service_role
-- only, so neither anon nor signed-in users can read or write it.
--
-- Additive: a new table and a new function.

CREATE TABLE IF NOT EXISTS public.contact_rate_limits (
  key text PRIMARY KEY,
  window_start timestamptz NOT NULL DEFAULT now(),
  hits integer NOT NULL DEFAULT 0
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'contact_rate_limits_key_is_sha256'
  ) THEN
    ALTER TABLE public.contact_rate_limits
      ADD CONSTRAINT contact_rate_limits_key_is_sha256
      CHECK (key ~ '^[0-9a-f]{64}$') NOT VALID;
  END IF;
END $$;

ALTER TABLE public.contact_rate_limits VALIDATE CONSTRAINT contact_rate_limits_key_is_sha256;

ALTER TABLE public.contact_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.contact_rate_limits FROM PUBLIC, anon, authenticated;

-- Returns true when this hit is allowed, false when the key is over p_max
-- hits inside the current p_window_seconds window.
CREATE OR REPLACE FUNCTION public.contact_rate_limit_hit(
  p_key text,
  p_max integer,
  p_window_seconds integer
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_hits integer;
BEGIN
  DELETE FROM public.contact_rate_limits WHERE window_start < now() - interval '1 day';

  INSERT INTO public.contact_rate_limits AS r (key, window_start, hits)
  VALUES (p_key, now(), 1)
  ON CONFLICT (key) DO UPDATE
    SET hits = CASE
          WHEN r.window_start < now() - make_interval(secs => p_window_seconds) THEN 1
          ELSE r.hits + 1
        END,
        window_start = CASE
          WHEN r.window_start < now() - make_interval(secs => p_window_seconds) THEN now()
          ELSE r.window_start
        END
  RETURNING hits INTO v_hits;

  RETURN v_hits <= p_max;
END;
$$;

REVOKE ALL ON FUNCTION public.contact_rate_limit_hit(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.contact_rate_limit_hit(text, integer, integer) TO service_role;
