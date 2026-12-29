-- 161_claim_matches_gmail_spellings.sql
--
-- create_profile_with_bh_id (migration 159) attached a prepared profile only on
-- lower(email) equality. Google returns the account's own spelling, so a person
-- registered without their Gmail dots, or with a +tag, signed in and got a
-- second, empty account. gmail.com and googlemail.com addresses now also match
-- ignoring dots, +tag and case. Every other domain stays exact. A verified
-- email is still required, an exact match still wins, and when two prepared
-- rows could be meant neither is claimed.
--
-- Everything else in the function is unchanged from 159.

-- NULL for any address that is not Gmail, so it never matches anything.
CREATE OR REPLACE FUNCTION public.gmail_match_key(p_email text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
  SELECT CASE
    WHEN split_part(lower(p_email), '@', 2) IN ('gmail.com', 'googlemail.com')
    THEN replace(split_part(split_part(lower(p_email), '@', 1), '+', 1), '.', '')
  END
$$;

REVOKE ALL ON FUNCTION public.gmail_match_key(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.gmail_match_key(text) TO service_role;

CREATE OR REPLACE FUNCTION public.create_profile_with_bh_id(
  p_auth0_user_id text,
  p_email text,
  p_full_name text DEFAULT 'New Hacker',
  p_role text DEFAULT 'hacker',
  p_email_verified boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_year text;
  v_next_num integer;
  v_bh_id text;
  v_id uuid;
  v_ghost_id uuid;
  v_ghost_role text;
  v_key text := public.gmail_match_key(p_email);
  v_ids uuid[];
BEGIN
  v_year := to_char(now(), 'YY');
  v_id := gen_random_uuid();

  -- Serialises BH-ID minting for this year (42 = "BH-ID sequence").
  PERFORM pg_advisory_xact_lock(42, v_year::int);

  IF p_email_verified IS TRUE THEN
    SELECT id, role
    INTO v_ghost_id, v_ghost_role
    FROM profiles
    WHERE auth0_user_id IS NULL
      AND email IS NOT NULL
      AND lower(email) = lower(p_email)
    ORDER BY created_at
    LIMIT 1;

    -- No exact match: the same Gmail mailbox written another way, but only
    -- when exactly one prepared row could be meant.
    IF v_ghost_id IS NULL AND v_key IS NOT NULL THEN
      SELECT array_agg(id)
      INTO v_ids
      FROM profiles
      WHERE auth0_user_id IS NULL
        AND public.gmail_match_key(email) = v_key;

      IF cardinality(v_ids) = 1 THEN
        SELECT id, role INTO v_ghost_id, v_ghost_role FROM profiles WHERE id = v_ids[1];
      END IF;
    END IF;
  ELSIF v_key IS NOT NULL AND EXISTS (
    SELECT 1 FROM profiles
    WHERE auth0_user_id IS NULL
      AND public.gmail_match_key(email) = v_key
  ) THEN
    -- An exact unverified address already stops at the unique email index.
    -- Another spelling must stop too, or it makes a second, empty account that
    -- blocks the claim after verification.
    RAISE unique_violation USING MESSAGE = 'a prepared profile is waiting for this email to be verified';
  END IF;

  IF v_ghost_id IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM profiles WHERE id = v_ghost_id AND slug_id IS NULL) THEN
      SELECT COALESCE(MAX(CAST(SPLIT_PART(slug_id, '-', 3) AS integer)), 0) + 1
      INTO v_next_num
      FROM profiles
      WHERE slug_id LIKE 'BH-' || v_year || '-%';

      v_bh_id := 'BH-' || v_year || '-' || LPAD(v_next_num::text, 3, '0');
    END IF;

    UPDATE profiles
    SET auth0_user_id = p_auth0_user_id,
        email = lower(p_email),
        -- Preserve the name prepared on the ghost row. The login name is only
        -- a fallback for a prepared row with no name.
        full_name = CASE
          WHEN full_name IS NOT NULL AND btrim(full_name) <> '' THEN full_name
          WHEN p_full_name IS NULL OR btrim(p_full_name) = '' THEN full_name
          ELSE btrim(p_full_name)
        END,
        role = CASE WHEN v_ghost_role = 'hacker' THEN p_role ELSE v_ghost_role END,
        is_claimed = true,
        slug_id = COALESCE(slug_id, v_bh_id),
        bh_id = COALESCE(bh_id, v_bh_id)
    WHERE id = v_ghost_id;

    RETURN jsonb_build_object(
      'id', v_ghost_id,
      'bh_id', (SELECT COALESCE(bh_id, v_bh_id) FROM profiles WHERE id = v_ghost_id)
    );
  END IF;

  SELECT COALESCE(MAX(CAST(SPLIT_PART(slug_id, '-', 3) AS integer)), 0) + 1
  INTO v_next_num
  FROM profiles
  WHERE slug_id LIKE 'BH-' || v_year || '-%';

  v_bh_id := 'BH-' || v_year || '-' || LPAD(v_next_num::text, 3, '0');

  INSERT INTO profiles (id, auth0_user_id, slug_id, bh_id, email, full_name, role, is_claimed)
  VALUES (v_id, p_auth0_user_id, v_bh_id, v_bh_id, p_email, p_full_name, p_role, true);

  RETURN jsonb_build_object('id', v_id, 'bh_id', v_bh_id);
END;
$$;

REVOKE ALL ON FUNCTION public.create_profile_with_bh_id(text, text, text, text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_profile_with_bh_id(text, text, text, text, boolean) TO service_role;

COMMENT ON FUNCTION public.create_profile_with_bh_id(text, text, text, text, boolean) IS
  'Atomically generates a sequential BH-ID (BH-YY-NNN) and inserts a new profile. Claims an identity-less (ghost) row on the same email only when p_email_verified is true, preserving an existing non-blank full_name. Uses pg_advisory_xact_lock to serialise concurrent signups.';
