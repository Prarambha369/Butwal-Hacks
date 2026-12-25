import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Mocks ───────────────────────────────────────────────────────────────────

vi.mock("@/lib/auth0", () => ({
  auth0: { getSession: vi.fn() },
}));

vi.mock("@/utils/supabase", () => ({
  createServiceClient: vi.fn(),
}));

vi.mock("@/lib/rate-limiter", () => ({
  withRateLimit: vi.fn((handler) => handler),
  checkRateLimit: vi.fn(),
}));

vi.mock("@/lib/validation", () => ({
  sanitizeUuid: vi.fn((v: string) => {
    // Simple UUID validator: return the input if it looks like a UUID, else empty
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    return uuidRegex.test(v) ? v : "";
  }),
  sanitizeUrl: vi.fn((v: string) => v),
  sanitizeString: vi.fn((v: string, max: number) => v?.slice(0, max)),
}));

vi.mock("@/lib/logger", () => ({
  logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn() },
}));

vi.mock("@/lib/analytics/server", () => ({
  captureServerEvent: vi.fn(),
}));

import { createServiceClient } from "@/utils/supabase";
import { auth0 } from "@/lib/auth0";

const mockedCreateServiceClient = createServiceClient as ReturnType<typeof vi.fn>;
const mockedGetSession = auth0.getSession as ReturnType<typeof vi.fn>;

// ─── Mock Database Builder ───────────────────────────────────────────────────

function buildMockDb() {
  const db: Record<string, ReturnType<typeof vi.fn>> = {};
  const methods = [
    "from", "select", "eq", "in", "or",
    "order", "limit", "single", "maybeSingle",
    "insert", "update", "delete",
  ] as const;

  for (const m of methods) {
    db[m] = vi.fn(() => db);
  }

  return db as unknown as ReturnType<typeof createServiceClient> & {
    from: ReturnType<typeof vi.fn>;
    select: ReturnType<typeof vi.fn>;
    eq: ReturnType<typeof vi.fn>;
    single: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
  };
}

function mockRequest(body: unknown, headers?: Record<string, string>): Request {
  return new Request("http://localhost:3000", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

const VALID_UUID = "123e4567-e89b-12d3-a456-426614174000";

// ═══════════════════════════════════════════════════════════════════════════════
// POST /api/events/checkin
// ═══════════════════════════════════════════════════════════════════════════════
describe("POST /api/events/checkin", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const db = buildMockDb();
    mockedCreateServiceClient.mockReturnValue(db);
    mockedGetSession.mockResolvedValue({ user: { sub: "auth0|12345" } });
  });

  // ── Auth ──────────────────────────────────────────────────────────

  it("returns 401 when not authenticated", async () => {
    mockedGetSession.mockResolvedValue(null);
    const { POST } = await import("../checkin/route");
    const res = await POST(mockRequest({ registration_id: VALID_UUID }));
    const body = await res.json();

    expect(res.status).toBe(401);
    expect(body.error).toBe("Unauthorized");
  });

  // ── Schema Validation ─────────────────────────────────────────────

  it("returns 400 for invalid registration_id (non-UUID string)", async () => {
    const { POST } = await import("../checkin/route");
    const res = await POST(mockRequest({ registration_id: "not-a-uuid" }));
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.error).toContain("BH-26-012");
  });

  it("returns 400 for missing registration_id", async () => {
    const { POST } = await import("../checkin/route");
    const res = await POST(mockRequest({}));
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.error).toContain("BH-26-012");
  });

  it("returns 400 for empty registration_id", async () => {
    const { POST } = await import("../checkin/route");
    const res = await POST(mockRequest({ registration_id: "" }));
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.error).toContain("BH-26-012");
  });

  // ── Authorization ──────────────────────────────────────────────────

  it("returns 403 when caller profile is not found", async () => {
    const db = buildMockDb();
    db.single.mockResolvedValueOnce({ data: null, error: null }); // profile query returns null
    mockedCreateServiceClient.mockReturnValue(db);
    const { POST } = await import("../checkin/route");

    const res = await POST(mockRequest({ registration_id: VALID_UUID }));
    const body = await res.json();

    expect(res.status).toBe(403);
    expect(body.error).toBe("Forbidden");
  });

  it("returns 403 when caller is neither event organizer nor maintainer", async () => {
    const db = buildMockDb();
    db.single
      .mockResolvedValueOnce({ data: { id: "caller-id", role: "hacker" }, error: null }) // caller profile
      .mockResolvedValueOnce({ data: { attended: false, events: { organizer_id: "other-organizer-id" } }, error: null }); // reg query
    mockedCreateServiceClient.mockReturnValue(db);
    const { POST } = await import("../checkin/route");

    const res = await POST(mockRequest({ registration_id: VALID_UUID }));
    const body = await res.json();

    expect(res.status).toBe(403);
    expect(body.error).toBe("Forbidden");
  });

  it("returns 403 for a maintainer-role profile without a verified staff email", async () => {
    mockedGetSession.mockResolvedValue({
      user: { sub: "auth0|12345", email: "someone@gmail.com", email_verified: true },
    });
    const db = buildMockDb();
    db.single
      .mockResolvedValueOnce({ data: { id: "caller-id", role: "maintainer" }, error: null }) // caller profile
      .mockResolvedValueOnce({ data: { attended: false, events: { organizer_id: "other-organizer-id" } }, error: null }); // reg query
    mockedCreateServiceClient.mockReturnValue(db);
    const { POST } = await import("../checkin/route");

    const res = await POST(mockRequest({ registration_id: VALID_UUID }));
    const body = await res.json();

    expect(res.status).toBe(403);
    expect(body.error).toBe("Forbidden");
    expect(db.update).not.toHaveBeenCalled();
  });

  it("keeps the original check-in time when attendance is confirmed again", async () => {
    const db = buildMockDb();
    db.single
      .mockResolvedValueOnce({ data: { id: "caller-id", role: "organizer" }, error: null })
      .mockResolvedValueOnce({
        data: { attended: true, check_in_at: "2026-11-01T09:00:00.000Z", events: { organizer_id: "caller-id" } },
        error: null,
      });
    mockedCreateServiceClient.mockReturnValue(db);
    const { POST } = await import("../checkin/route");

    const res = await POST(mockRequest({ registration_id: VALID_UUID, attended: true }));

    expect(res.status).toBe(200);
    expect(db.update.mock.calls[0][0].check_in_at).toBe("2026-11-01T09:00:00.000Z");
  });

  it("allows maintainer to check in regardless of event organizer_id", async () => {
    mockedGetSession.mockResolvedValue({
      user: { sub: "auth0|12345", email: "staff@butwalhacks.com", email_verified: true },
    });
    const db = buildMockDb();
    db.single
      .mockResolvedValueOnce({ data: { id: "caller-id", role: "maintainer" }, error: null }) // caller profile
      .mockResolvedValueOnce({ data: { attended: false, events: { organizer_id: "other-organizer-id" } }, error: null }) // reg query
      .mockResolvedValueOnce({ data: null, error: null }); // update result
    mockedCreateServiceClient.mockReturnValue(db);
    const { POST } = await import("../checkin/route");

    const res = await POST(mockRequest({ registration_id: VALID_UUID }));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.attended).toBe(true);
  });

  // ── Toggle (attended not provided) ────────────────────────────────

  it("toggles attended when caller is event organizer (currently false → true)", async () => {
    const db = buildMockDb();
    db.single
      .mockResolvedValueOnce({ data: { id: "organizer-id", role: "organizer" }, error: null }) // caller profile
      .mockResolvedValueOnce({ data: { attended: false, events: { organizer_id: "organizer-id" } }, error: null }) // reg query
      .mockResolvedValueOnce({ data: null, error: null }); // update result
    mockedCreateServiceClient.mockReturnValue(db);
    const { POST } = await import("../checkin/route");

    const res = await POST(mockRequest({ registration_id: VALID_UUID }));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.attended).toBe(true);
    expect(db.update).toHaveBeenCalledWith({
      attended: true,
      checked_in: true,
      check_in_at: expect.any(String),
    });
  });

  it("toggles attended when caller is event organizer (currently true → false)", async () => {
    const db = buildMockDb();
    db.single
      .mockResolvedValueOnce({ data: { id: "organizer-id", role: "organizer" }, error: null }) // caller profile
      .mockResolvedValueOnce({ data: { attended: true, events: { organizer_id: "organizer-id" } }, error: null }) // reg query
      .mockResolvedValueOnce({ data: null, error: null }); // update result
    mockedCreateServiceClient.mockReturnValue(db);
    const { POST } = await import("../checkin/route");

    const res = await POST(mockRequest({ registration_id: VALID_UUID }));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.attended).toBe(false);
    expect(db.update).toHaveBeenCalledWith({
      attended: false,
      checked_in: false,
      check_in_at: null,
    });
  });

  it("returns 404 when registration not found for checkin", async () => {
    const db = buildMockDb();
    db.single
      .mockResolvedValueOnce({ data: { id: "organizer-id", role: "organizer" }, error: null }) // caller profile
      .mockResolvedValueOnce({ data: null, error: null }); // reg query returns null
    mockedCreateServiceClient.mockReturnValue(db);
    const { POST } = await import("../checkin/route");

    const res = await POST(mockRequest({ registration_id: VALID_UUID }));
    const body = await res.json();

    expect(res.status).toBe(404);
    expect(body.error).toBe("Registration not found");
  });

  // ── Explicit attended value ───────────────────────────────────────

  it("accepts attended: true to force check-in for event organizer", async () => {
    const db = buildMockDb();
    db.single
      .mockResolvedValueOnce({ data: { id: "organizer-id", role: "organizer" }, error: null }) // caller profile
      .mockResolvedValueOnce({ data: { attended: false, events: { organizer_id: "organizer-id" } }, error: null }); // reg query
    mockedCreateServiceClient.mockReturnValue(db);
    const { POST } = await import("../checkin/route");

    const res = await POST(mockRequest({ registration_id: VALID_UUID, attended: true }));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.attended).toBe(true);
    expect(db.update).toHaveBeenCalledWith({
      attended: true,
      checked_in: true,
      check_in_at: expect.any(String),
    });
  });

  it("accepts attended: false to force undo check-in for event organizer", async () => {
    const db = buildMockDb();
    db.single
      .mockResolvedValueOnce({ data: { id: "organizer-id", role: "organizer" }, error: null }) // caller profile
      .mockResolvedValueOnce({ data: { attended: true, events: { organizer_id: "organizer-id" } }, error: null }); // reg query
    mockedCreateServiceClient.mockReturnValue(db);
    const { POST } = await import("../checkin/route");

    const res = await POST(mockRequest({ registration_id: VALID_UUID, attended: false }));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.attended).toBe(false);
    expect(db.update).toHaveBeenCalledWith({
      attended: false,
      checked_in: false,
      check_in_at: null,
    });
  });

  // ── Error handling ────────────────────────────────────────────────

  it("returns 500 when Supabase update fails", async () => {
    const db = buildMockDb();
    db.single
      .mockResolvedValueOnce({ data: { id: "organizer-id", role: "organizer" }, error: null }) // caller profile
      .mockResolvedValueOnce({ data: { attended: false, events: { organizer_id: "organizer-id" } }, error: null }); // reg query
    db.update.mockReturnValueOnce({
      eq: vi.fn().mockResolvedValueOnce({ error: new Error("DB failure") }),
    });
    mockedCreateServiceClient.mockReturnValue(db);
    const { POST } = await import("../checkin/route");

    const res = await POST(mockRequest({ registration_id: VALID_UUID, attended: true }));
    const body = await res.json();

    expect(res.status).toBe(500);
    expect(body.error).toBe("Internal Server Error");
  });

  it("returns 404 when registration query returns null data", async () => {
    const db = buildMockDb();
    db.single
      .mockResolvedValueOnce({ data: { id: "organizer-id", role: "organizer" }, error: null }) // caller profile
      .mockResolvedValueOnce({ data: null, error: new Error("Query failed") }); // reg query
    mockedCreateServiceClient.mockReturnValue(db);
    const { POST } = await import("../checkin/route");

    const res = await POST(mockRequest({ registration_id: VALID_UUID }));
    const body = await res.json();

    expect(res.status).toBe(404);
    expect(body.error).toBe("Registration not found");
  });

  // ── At the door: BH-ID and the event being scanned for ────────────

  const EVENT = "223e4567-e89b-12d3-a456-426614174000";
  const registration = {
    id: VALID_UUID,
    event_id: EVENT,
    attended: false,
    profiles: { full_name: "Asha Rai" },
    events: { organizer_id: "organizer-id" },
  };

  async function post(callerRow: unknown, reg: unknown, body: unknown) {
    const db = buildMockDb();
    db.single
      .mockResolvedValueOnce({ data: callerRow, error: null })
      .mockResolvedValueOnce({ data: reg, error: null });
    mockedCreateServiceClient.mockReturnValue(db);
    const { POST } = await import("../checkin/route");
    const res = await POST(mockRequest(body));
    return { db, status: res.status, body: await res.json() };
  }

  it("checks someone in by the BH-ID they read out, however it is typed", async () => {
    const { db, status, body } = await post({ id: "organizer-id", role: "organizer" }, registration, {
      bh_id: " bh-26-012 ",
      event_id: EVENT,
      attended: true,
    });

    expect(status).toBe(200);
    expect(body).toMatchObject({ attended: true, name: "Asha Rai" });
    expect(db.eq.mock.calls).toContainEqual(["profiles.bh_id", "BH-26-012"]);
    expect(db.eq.mock.calls).toContainEqual(["event_id", EVENT]);
    expect(db.eq.mock.calls.at(-1)).toEqual(["id", VALID_UUID]);
  });

  it("does not tell a stranger whether a BH-ID is registered", async () => {
    const stranger = { id: "someone", role: "organizer" };
    const ask = { bh_id: "BH-26-012", event_id: EVENT };
    const registered = await post(stranger, registration, ask);
    const notRegistered = await post(stranger, null, ask);

    expect(registered.status).toBe(404);
    expect([registered.status, registered.body]).toEqual([notRegistered.status, notRegistered.body]);
    expect(registered.db.update).not.toHaveBeenCalled();
  });

  it("refuses a BH-ID without the event, and a code for another event", async () => {
    const organizer = { id: "organizer-id", role: "organizer" };
    expect((await post(organizer, registration, { bh_id: "BH-26-012" })).status).toBe(400);

    const other = await post(organizer, { ...registration, event_id: "other" }, {
      registration_id: VALID_UUID,
      event_id: EVENT,
      attended: true,
    });
    expect(other.status).toBe(409);
    expect(other.db.update).not.toHaveBeenCalled();
  });
});
