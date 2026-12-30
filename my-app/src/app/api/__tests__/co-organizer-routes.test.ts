/**
 * Every route whose ownership check changed, seen by a co-organizer of event A
 * (role hacker), who must get event A and nothing of event B.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/auth0", () => ({ auth0: { getSession: vi.fn(async () => ({ user: { sub: "auth0|co" } })) } }));
vi.mock("@/utils/supabase", () => ({ createServiceClient: vi.fn() }));
vi.mock("@/lib/rate-limiter", () => ({ withRateLimit: <T>(h: T) => h }));
vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn() } }));
vi.mock("@/lib/analytics/server", () => ({ captureServerEvent: vi.fn() }));
vi.mock("@/lib/verify/resolve", () => ({
  resolveVerifiable: vi.fn(async (_db: unknown, id: string) => ({
    kind: "certificate",
    certificate: {
      id, status: "issued", issue_date: "2026-01-01T00:00:00Z",
      events: { id: id.startsWith("a") ? "aaaaaaaa-0000-4000-8000-000000000000" : "bbbbbbbb-0000-4000-8000-000000000000" },
      profile: { is_claimed: false },
    },
  })),
  isCertificateActive: () => true,
  isClaimed: () => false,
}));
vi.mock("@/lib/certificates/templates", () => ({ resolveTemplateForEvent: vi.fn(async () => null) }));
vi.mock("@/lib/certificates/render", () => ({ renderCertificate: vi.fn(async () => ({ bytes: new Uint8Array(1), warnings: [] })) }));
vi.mock("cloudinary", () => ({
  v2: { config: vi.fn(() => ({ cloud_name: "x" })), utils: { api_sign_request: () => "sig" }, api: {} },
}));

import { NextRequest } from "next/server";
import { createServiceClient } from "@/utils/supabase";

const A = "aaaaaaaa-0000-4000-8000-000000000000";
const B = "bbbbbbbb-0000-4000-8000-000000000000";
const REG_A = "a1111111-0000-4000-8000-000000000000";
const REG_B = "b1111111-0000-4000-8000-000000000000";

type Row = Record<string, unknown>;
const tables: Record<string, Row[]> = {
  profiles: [{ id: "co", auth0_user_id: "auth0|co", role: "hacker" }],
  events: [{ id: A, organizer_id: "main" }, { id: B, organizer_id: "other" }],
  event_organizers: [{ event_id: A, profile_id: "co", events: { end_date: new Date().toISOString() } }],
  trust_markers: [{ id: "marker", created_at: "2026-01-01T00:00:00Z" }],
  event_registrations: [
    { id: REG_A, event_id: A, attended: false, events: { organizer_id: "main" }, profiles: { full_name: "Asha" } },
    { id: REG_B, event_id: B, attended: false, events: { organizer_id: "other" }, profiles: { full_name: "Bina" } },
  ],
  certificates: [],
  conduct_reports: [],
};
const calls: unknown[][] = [];

function from(table: string) {
  let rows = tables[table] ?? [];
  const note = (...args: unknown[]) => (calls.push([table, ...args]), chain);
  const chain = {
    select: () => chain,
    order: () => chain,
    range: () => chain,
    limit: () => chain,
    update: () => chain,
    insert: () => chain,
    eq: (k: string, v: unknown) => {
      rows = rows.filter((r) => !(k in r) || r[k] === v);
      return note("eq", k, v);
    },
    in: (k: string, v: unknown[]) => note("in", k, v),
    or: (filter: string) => note("or", filter),
    single: async () => ({ data: rows[0] ?? null, error: null }),
    maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
    then: (done: (r: unknown) => unknown) => done({ data: rows, error: null }),
  };
  return chain;
}

const url = "http://localhost/api";
const get = () => new NextRequest(url);
const post = (body: unknown) => new NextRequest(url, { method: "POST", body: JSON.stringify(body) });
const event = (eventId: string) => ({ params: Promise.resolve({ eventId }) });

beforeEach(() => {
  calls.length = 0;
  vi.mocked(createServiceClient).mockReturnValue({ from, rpc: async () => ({ error: null }) } as never);
});

describe("co-organizer of event A", () => {
  it("reads attendees of A, not of B", async () => {
    const { GET } = await import("../events/[eventId]/registrations/route");
    expect((await GET(get(), event(A))).status).toBe(200);
    expect((await GET(get(), event(B))).status).toBe(403);
  });

  it("exports certificates of A, not of B", async () => {
    const { GET } = await import("../events/[eventId]/export-certificates/route");
    // Past the access check: the fixture has no certificates to export.
    expect((await GET(get(), event(A))).status).toBe(404);
    expect((await GET(get(), event(B))).status).toBe(403);
  });

  it("checks people in at A, not at B", async () => {
    const { POST } = await import("../events/checkin/route");
    expect((await POST(post({ registration_id: REG_A }))).status).toBe(200);
    expect((await POST(post({ registration_id: REG_B }))).status).toBe(403);
  });

  it("prints an unclaimed certificate of A, not of B", async () => {
    const { GET } = await import("../certificates/[id]/pdf/route");
    const print = (id: string) => GET(get(), { params: Promise.resolve({ id }) });
    expect((await print(REG_A)).status).toBe(200);
    expect((await print(REG_B)).status).toBe(403);
  });

  it("lists A in the events and metrics routes", async () => {
    const events = await import("../events/route");
    const metrics = await import("../organizer/metrics/route");
    await events.GET(get());
    await metrics.GET(get());
    const filter = ["events", "or", `organizer_id.eq.co,id.in.(${A})`];
    expect(calls.filter((c) => c[1] === "or")).toEqual([filter, filter]);
  });

  it("sees reports about A only", async () => {
    const { GET } = await import("../reports/route");
    await GET(get());
    expect(calls).toContainEqual(["conduct_reports", "in", "event_id", [A]]);
  });

  it("issues markers for A, not for B or without an event", async () => {
    const { POST } = await import("../v1/issue-marker/route");
    const issue = (eventId?: string) => POST(post({ email: "x@example.com", title: "T", eventId }));
    // 400 for an invalid body would hide the check, so B must be exactly 403.
    expect((await issue(B)).status).toBe(403);
    expect((await issue()).status).toBe(403);
    const allowed = await issue(A);
    expect(allowed.status).toBe(200);
    expect(await allowed.json()).toMatchObject({ ok: true });
  });

  it("loses the attendee list and check-in a week after the event", async () => {
    const [row] = tables.event_organizers;
    const open = row.events;
    row.events = { end_date: new Date(Date.now() - 8 * 86_400_000).toISOString() };
    try {
      const { GET } = await import("../events/[eventId]/registrations/route");
      const { POST } = await import("../events/checkin/route");
      expect((await GET(get(), event(A))).status).toBe(403);
      expect((await POST(post({ registration_id: REG_A }))).status).toBe(403);
    } finally {
      row.events = open;
    }
  });

  it("may sign a banner upload", async () => {
    vi.stubEnv("NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME", "x");
    vi.stubEnv("CLOUDINARY_API_KEY", "k");
    vi.stubEnv("CLOUDINARY_API_SECRET", "s");
    const { POST } = await import("../cloudinary-signature/route");
    expect((await POST(post({ entity_type: "event_banner" }))).status).toBe(200);
    vi.unstubAllEnvs();
  });
});
