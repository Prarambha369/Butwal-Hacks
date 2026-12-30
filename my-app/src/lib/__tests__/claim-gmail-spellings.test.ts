import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * No database in this suite, so this pins the source, as the test for 159 does.
 * The behaviour itself is checked by supabase/tests/161_gmail_claim.sql.
 */
const read = (name: string) => readFileSync(join(process.cwd(), "..", "supabase/migrations", name), "utf8");

describe("migration 161: claim matches Gmail spellings", () => {
  it("changes nothing in the claim's update, insert or grants", () => {
    const tail = (sql: string) => sql.slice(sql.indexOf("IF v_ghost_id IS NOT NULL THEN"), sql.indexOf("COMMENT ON"));
    expect(tail(read("161_claim_matches_gmail_spellings.sql")).trim()).toBe(
      tail(read("159_preserve_claimed_profile_name.sql")).trim(),
    );
  });
});
