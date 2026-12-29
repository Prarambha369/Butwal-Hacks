import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Claiming a prepared profile must keep the name the person was registered
 * with. Migration 149 overwrote full_name with the Auth0 login name; migration
 * 159 keeps an existing non-blank name and falls back to the login name only
 * when the prepared row has none.
 *
 * There is no database in this suite, so these assert the migration source the
 * same way the event-slug and partner migrations do: pin the clauses and the
 * security shape that must survive any future edit.
 */
const sql = readFileSync(
  join(process.cwd(), "..", "supabase/migrations/159_preserve_claimed_profile_name.sql"),
  "utf8",
);

describe("migration 159: claim keeps the prepared profile name", () => {
  it("keeps an existing non-blank full_name on claim", () => {
    expect(sql).toMatch(
      /WHEN full_name IS NOT NULL AND btrim\(full_name\) <> '' THEN full_name/,
    );
  });

  it("fills full_name from the login name only when the prepared name is blank", () => {
    expect(sql).toMatch(
      /WHEN p_full_name IS NULL OR btrim\(p_full_name\) = '' THEN full_name\s+ELSE btrim\(p_full_name\)/,
    );
  });

  it("still requires a verified email before a ghost row can be claimed", () => {
    const verifiedStart = sql.indexOf("IF p_email_verified IS TRUE THEN");
    const verifiedEnd = sql.indexOf("END IF;", verifiedStart);
    expect(verifiedStart).toBeGreaterThan(-1);
    const verifiedBlock = sql.slice(verifiedStart, verifiedEnd);
    expect(verifiedBlock).toContain("INTO v_ghost_id");
    expect(verifiedBlock).not.toContain("UPDATE profiles");

    const claimStart = sql.indexOf("IF v_ghost_id IS NOT NULL THEN");
    const updateStart = sql.indexOf("UPDATE profiles", claimStart);
    const claimBlock = sql.slice(claimStart, updateStart);
    expect(claimStart).toBeGreaterThan(verifiedEnd);
    expect(updateStart).toBeGreaterThan(claimStart);
    expect(claimBlock).toContain("END IF;");
    expect(sql.slice(updateStart, sql.indexOf("RETURN jsonb_build_object", updateStart))).toContain(
      "is_claimed = true",
    );
  });

  it("keeps the 5-argument signature, SECURITY DEFINER and search_path", () => {
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.create_profile_with_bh_id(");
    expect(sql).toMatch(
      /p_auth0_user_id text,\s+p_email text,\s+p_full_name text DEFAULT 'New Hacker',\s+p_role text DEFAULT 'hacker',\s+p_email_verified boolean DEFAULT false/,
    );
    expect(sql).toContain("SECURITY DEFINER");
    expect(sql).toContain("SET search_path = public, pg_temp");
  });

  it("re-applies the execute restriction to service_role only", () => {
    expect(sql).toContain(
      "REVOKE ALL ON FUNCTION public.create_profile_with_bh_id(text, text, text, text, boolean) FROM PUBLIC, anon, authenticated;",
    );
    expect(sql).toContain(
      "GRANT EXECUTE ON FUNCTION public.create_profile_with_bh_id(text, text, text, text, boolean) TO service_role;",
    );
  });

  it("leaves fresh inserts writing the login name", () => {
    expect(sql).toMatch(
      /INSERT INTO profiles[\s\S]*?VALUES \(v_id, p_auth0_user_id, v_bh_id, v_bh_id, p_email, p_full_name, p_role, true\);/,
    );
  });
});
