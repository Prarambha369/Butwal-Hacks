-- Behaviour of migration 161. Run against a THROWAWAY Postgres only:
--   psql -v ON_ERROR_STOP=1 -f supabase/tests/161_gmail_claim.sql
-- from the repository root, on an empty database.
BEGIN;

CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY, auth0_user_id text, slug_id text, bh_id text,
  email text UNIQUE, full_name text, role text DEFAULT 'hacker',
  is_claimed boolean DEFAULT false, created_at timestamptz DEFAULT now()
);

\i supabase/migrations/161_claim_matches_gmail_spellings.sql

CREATE FUNCTION pg_temp.ghost(p_email text) RETURNS uuid LANGUAGE sql AS $$
  INSERT INTO profiles (id, email, full_name) VALUES (gen_random_uuid(), p_email, 'Prepared') RETURNING id
$$;
CREATE FUNCTION pg_temp.sign_in(p_email text, p_verified boolean DEFAULT true) RETURNS uuid LANGUAGE sql AS $$
  SELECT (create_profile_with_bh_id('auth0|' || gen_random_uuid(), p_email, 'Login Name', 'hacker', p_verified)->>'id')::uuid
$$;

DO $$
DECLARE a uuid; b uuid; c uuid;
BEGIN
  a := pg_temp.ghost('ashathapa@gmail.com');
  ASSERT pg_temp.sign_in('Asha.Thapa@gmail.com') = a, 'dots and case';

  a := pg_temp.ghost('binathapa+hack@gmail.com');
  ASSERT pg_temp.sign_in('binathapa@gmail.com') = a, '+tag';

  a := pg_temp.ghost('chandra.kc@gmail.com');
  ASSERT pg_temp.sign_in('chandrakc@googlemail.com') = a, 'googlemail';

  a := pg_temp.ghost('dev.rana@example.com');
  ASSERT pg_temp.sign_in('devrana@example.com') <> a, 'other domains stay exact';

  a := pg_temp.ghost('elina.rai@gmail.com');
  BEGIN
    PERFORM pg_temp.sign_in('elinarai@gmail.com', false);
    RAISE EXCEPTION 'unverified must not create or claim';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  ASSERT (SELECT auth0_user_id IS NULL FROM profiles WHERE id = a), 'unverified claims nothing';
  ASSERT pg_temp.sign_in('elinarai@gmail.com') = a, 'claims once verified';

  a := pg_temp.ghost('f.gurung@gmail.com');
  b := pg_temp.ghost('fg.urung@gmail.com');
  c := pg_temp.sign_in('fgurung@gmail.com');
  ASSERT c <> a AND c <> b, 'two matches claim none';
  ASSERT (SELECT count(*) = 2 FROM profiles WHERE id IN (a, b) AND auth0_user_id IS NULL), 'both still unclaimed';
  ASSERT pg_temp.sign_in('fg.urung@gmail.com') = b, 'exact match wins';
END $$;

SELECT 'migration 161: all checks passed' AS result;
ROLLBACK;
