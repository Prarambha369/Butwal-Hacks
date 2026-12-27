import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect, vi } from "vitest";

/**
 * The other tests mock the database, so a column that does not exist passes them all.
 * This runs a connect and a sync and compares every column they name with the migrations.
 */

const used: Record<string, Set<string>> = {};

const connection = {
  auth0_user_id: "auth0|primary",
  refresh_token_enc: "enc",
  access_token_enc: "enc",
  access_token_expires_at: null, // forces a refresh, which writes the new token
  calendar_id: "primary",
  sync_enabled: true,
  google_event_ids: {},
};
const event = { id: "1", slug: "a", title: "A", start_date: "2027-01-15T04:00:00Z", end_date: "2027-01-17T11:00:00Z" };

function from(table: string) {
  const note = (names: string[]) => {
    names.forEach((name) => (used[table] ??= new Set()).add(name));
    return query;
  };
  const query = {
    select: (list: string) => note(list.split(",").map((name) => name.trim())),
    eq: (name: string) => note([name]),
    update: (row: object) => note(Object.keys(row)),
    upsert: (row: object) => note(Object.keys(row)),
    insert: (rows: object[]) => note(rows.flatMap((row) => Object.keys(row))),
    maybeSingle: async () => ({ data: connection, error: null }),
    then: (resolve: (v: unknown) => void) => resolve({ data: [event], error: null }),
  };
  return query;
}

vi.mock("@/utils/supabase", () => ({
  createServiceClient: () => ({
    from: (table: string) => from(table),
    rpc: async () => ({ data: "token", error: null }),
  }),
}));
vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn() } }));
vi.mock("@/lib/google-calendar/client", () => ({
  refreshAccessToken: async () => ({ access_token: "at", expires_in: 3600 }),
  createEvent: async () => ({ id: "g1" }),
  patchEvent: vi.fn(),
  GoogleApiError: class extends Error {},
}));

import { syncUserCalendar } from "@/lib/google-calendar/sync";
import { recordSyncError, upsertConnection } from "@/lib/google-calendar/tokens";

const MIGRATIONS = join(process.cwd(), "..", "supabase", "migrations");
const sql = readdirSync(MIGRATIONS)
  .filter((file) => file.endsWith(".sql"))
  .map((file) => readFileSync(join(MIGRATIONS, file), "utf8"))
  .join("\n");

function columnsOf(table: string): string[] {
  const created = [...sql.matchAll(new RegExp(`CREATE TABLE IF NOT EXISTS (?:public\\.)?${table} \\(([\\s\\S]*?)\\);`, "g"))]
    .flatMap(([, body]) => [...body.matchAll(/(?:^|[,\n])\s*(\w+) (?:uuid|text|timestamptz|boolean|jsonb|bigserial)\b/g)]);
  const added = [...sql.matchAll(new RegExp(`ALTER TABLE (?:public\\.)?${table}\\s+ADD COLUMN IF NOT EXISTS (\\w+)`, "g"))];
  return [...created, ...added].map(([, name]) => name);
}

describe("the calendar's database columns", () => {
  it("all exist in the migrations", async () => {
    await upsertConnection({
      auth0UserId: "auth0|primary",
      refreshToken: "rt",
      accessToken: "at",
      expiresAt: 1,
      scopes: null,
      googleEmail: null,
    });
    await syncUserCalendar("auth0|primary");
    await recordSyncError("auth0|primary", "x");

    expect(Object.keys(used).sort()).toEqual([
      "events",
      "google_calendar_connections",
      "google_calendar_sync_log",
    ]);
    const missing = Object.entries(used).flatMap(([table, names]) => {
      const columns = columnsOf(table);
      return [...names].filter((name) => !columns.includes(name)).map((name) => `${table}.${name}`);
    });
    expect(missing).toEqual([]);
  });
});
