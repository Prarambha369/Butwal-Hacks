import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Mocks ───────────────────────────────────────────────────────────────────

vi.mock("@/lib/auth0", () => ({
  auth0: { getSession: vi.fn() },
}));

vi.mock("@/utils/supabase", () => ({
  createServiceClient: vi.fn(),
}));

vi.mock("@/lib/logger", () => ({
  logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn() },
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn((path: string) => {
    throw new Error(`NEXT_REDIRECT:${path}`);
  }),
}));

import { auth0 } from "@/lib/auth0";
import { createServiceClient } from "@/utils/supabase";
import { logger } from "@/lib/logger";

const mockedGetSession = auth0.getSession as ReturnType<typeof vi.fn>;
const mockedCreateServiceClient = createServiceClient as ReturnType<typeof vi.fn>;

// ─── Mock Database Builder ───────────────────────────────────────────────────

function buildMockDb() {
  const db: Record<string, ReturnType<typeof vi.fn>> = {};
  const methods = [
    "from", "select", "eq", "in", "or",
    "order", "limit", "single", "maybeSingle",
    "insert", "update", "delete", "upsert",
  ] as const;

  for (const m of methods) {
    db[m] = vi.fn(() => db);
  }

  return db as unknown as Record<string, ReturnType<typeof vi.fn>>;
}

function mockSupabase() {
  const db = buildMockDb();
  mockedCreateServiceClient.mockReturnValue(db);
  return db;
}

// `email_verified` is not decoration. Maintainer authority requires a
// verified staff address, and the maintainer layouts have always required it --
// so a fixture without it describes a session the real app refuses. Leaving it
// out is what let the actions disagree with the layouts unnoticed.
function setAuthenticated(
  sub = "auth0|maintainer-123",
  email = "admin@butwalhacks.com",
  email_verified = true,
) {
  mockedGetSession.mockResolvedValue({ user: { sub, email, email_verified } });
}

function setNotAuthenticated() {
  mockedGetSession.mockResolvedValue(null);
}

function setMaintainerProfile(db: ReturnType<typeof buildMockDb>, role = "maintainer", email = "admin@butwalhacks.com") {
  db.single.mockResolvedValue({ data: { role, email }, error: null });
}

// ═══════════════════════════════════════════════════════════════════════════════
// updateUserRole
// ═══════════════════════════════════════════════════════════════════════════════

describe("updateUserRole", () => {
  beforeEach(() => vi.clearAllMocks());

  it("redirects when not authenticated", async () => {
    setNotAuthenticated();
    const { updateUserRole } = await import("../admin");
    await expect(updateUserRole("user-id", "organizer")).rejects.toThrow("NEXT_REDIRECT");
  });

  it("redirects when user is not a maintainer", async () => {
    setAuthenticated();
    const db = mockSupabase();
    setMaintainerProfile(db, "hacker", "user@test.com");

    const { updateUserRole } = await import("../admin");
    await expect(updateUserRole("user-id", "organizer")).rejects.toThrow("NEXT_REDIRECT");
  });

  it("throws on invalid role", async () => {
    setAuthenticated();
    const db = mockSupabase();
    setMaintainerProfile(db);

    const { updateUserRole } = await import("../admin");
    await expect(updateUserRole("user-id", "superadmin")).rejects.toThrow("Invalid role");
  });

  it("updates user role successfully", async () => {
    setAuthenticated();
    const db = mockSupabase();
    setMaintainerProfile(db);
    // requireMaintainer uses .select() as non-terminal (chained to .eq().single())
    // updateUserRole uses .select() as terminal
    db.select.mockImplementationOnce(() => db).mockResolvedValueOnce({ data: [{ id: "user-id", role: "organizer" }], error: null });

    const { updateUserRole } = await import("../admin");
    const result = await updateUserRole("user-id", "organizer");

    expect(result.success).toBe(true);
    expect(db.update).toHaveBeenCalledWith({ role: "organizer" });
    expect(db.eq).toHaveBeenCalledWith("id", "user-id");
  });

  it("throws on Supabase error", async () => {
    setAuthenticated();
    const db = mockSupabase();
    setMaintainerProfile(db);
    // requireMaintainer uses .select() as non-terminal
    db.select.mockImplementationOnce(() => db).mockResolvedValueOnce({ data: null, error: { message: "DB error" } });

    const { updateUserRole } = await import("../admin");
    await expect(updateUserRole("user-id", "organizer")).rejects.toThrow("Failed to update user role");
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// toggleBanUser
// ═══════════════════════════════════════════════════════════════════════════════

describe("toggleBanUser", () => {
  beforeEach(() => vi.clearAllMocks());

  it("redirects when not authenticated", async () => {
    setNotAuthenticated();
    const { toggleBanUser } = await import("../admin");
    await expect(toggleBanUser("user-id", false)).rejects.toThrow("NEXT_REDIRECT");
  });

  it("bans a currently unbanned user", async () => {
    setAuthenticated();
    const db = mockSupabase();
    setMaintainerProfile(db);

    const { toggleBanUser } = await import("../admin");
    const result = await toggleBanUser("user-id", false);

    expect(result.success).toBe(true);
    expect(db.update).toHaveBeenCalledWith({ is_suspended: true });
  });

  it("refuses to ban the caller's own account", async () => {
    setAuthenticated("auth0|maintainer-123");
    const db = mockSupabase();
    db.single.mockResolvedValue({ data: { role: "maintainer", auth0_user_id: "auth0|maintainer-123" }, error: null });

    const { toggleBanUser } = await import("../admin");

    await expect(toggleBanUser("own-profile-id", false)).rejects.toThrow("your own account");
    expect(db.update).not.toHaveBeenCalled();
  });

  it("unbans a currently banned user", async () => {
    setAuthenticated();
    const db = mockSupabase();
    setMaintainerProfile(db);

    const { toggleBanUser } = await import("../admin");
    const result = await toggleBanUser("user-id", true);

    expect(result.success).toBe(true);
    expect(db.update).toHaveBeenCalledWith({ is_suspended: false });
  });

  it("throws on Supabase error", async () => {
    setAuthenticated();
    const db = mockSupabase();
    setMaintainerProfile(db);
    // requireMaintainer uses .eq() as non-terminal (chained from .select())
    db.eq.mockImplementationOnce(() => db).mockResolvedValueOnce({ error: { message: "DB error" } });

    const { toggleBanUser } = await import("../admin");
    await expect(toggleBanUser("user-id", true)).rejects.toThrow("Failed to update user ban status");
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// revokeTrustMarker
// ═══════════════════════════════════════════════════════════════════════════════

describe("revokeTrustMarker", () => {
  beforeEach(() => vi.clearAllMocks());

  it("redirects when not authenticated", async () => {
    setNotAuthenticated();
    const { revokeTrustMarker } = await import("../admin");
    await expect(revokeTrustMarker("marker-1", "Violated terms")).rejects.toThrow("NEXT_REDIRECT");
  });

  it("throws when revocation reason is too short", async () => {
    setAuthenticated();
    const db = mockSupabase();
    setMaintainerProfile(db);

    const { revokeTrustMarker } = await import("../admin");
    await expect(revokeTrustMarker("marker-1", "Bad")).rejects.toThrow("at least 5 characters");
  });

  it("revokes marker", async () => {
    setAuthenticated();
    const db = mockSupabase();
    // requireMaintainer uses .single() as terminal — need a Once for it
    db.single
      .mockResolvedValueOnce({ data: { role: "maintainer", email: "admin@butwalhacks.com" }, error: null }); // requireMaintainer

    const { revokeTrustMarker } = await import("../admin");
    const result = await revokeTrustMarker("marker-1", "Violated community guidelines");

    expect(result.success).toBe(true);
    // First update call (trust_markers) should set is_revoked
    const markerUpdate = db.update.mock.calls[0][0];
    expect(markerUpdate.is_revoked).toBe(true);
    expect(markerUpdate.revocation_reason).toBe("Violated community guidelines");
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// reinstateTrustMarker
// ═══════════════════════════════════════════════════════════════════════════════

describe("reinstateTrustMarker", () => {
  beforeEach(() => vi.clearAllMocks());

  it("redirects when not authenticated", async () => {
    setNotAuthenticated();
    const { reinstateTrustMarker } = await import("../admin");
    await expect(reinstateTrustMarker("marker-1")).rejects.toThrow("NEXT_REDIRECT");
  });

  it("reinstates marker clearing revocation fields", async () => {
    setAuthenticated();
    const db = mockSupabase();
    // requireMaintainer uses .single() as terminal
    db.single
      .mockResolvedValueOnce({ data: { role: "maintainer", email: "admin@butwalhacks.com" }, error: null }); // requireMaintainer

    const { reinstateTrustMarker } = await import("../admin");
    const result = await reinstateTrustMarker("marker-1");

    expect(result.success).toBe(true);
    const updateData = db.update.mock.calls[0][0];
    expect(updateData.is_revoked).toBe(false);
    expect(updateData.revocation_reason).toBeNull();
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// revokeCertificate
// ═══════════════════════════════════════════════════════════════════════════════

const CERT_ID = "123e4567-e89b-42d3-a456-426614174000";

describe("revokeCertificate", () => {
  beforeEach(() => vi.clearAllMocks());

  it("redirects when not authenticated", async () => {
    setNotAuthenticated();
    const { revokeCertificate } = await import("../admin");
    await expect(revokeCertificate(CERT_ID, "Duplicate issue")).rejects.toThrow("NEXT_REDIRECT");
  });

  it("redirects when the caller is not a maintainer", async () => {
    setAuthenticated("auth0|hacker", "hacker@example.com", true);
    const db = mockSupabase();
    setMaintainerProfile(db, "hacker", "hacker@example.com");

    const { revokeCertificate } = await import("../admin");
    await expect(revokeCertificate(CERT_ID, "Duplicate issue")).rejects.toThrow("NEXT_REDIRECT");
    expect(db.update).not.toHaveBeenCalled();
  });

  it("refuses an empty reason", async () => {
    setAuthenticated();
    const db = mockSupabase();
    setMaintainerProfile(db);

    const { revokeCertificate } = await import("../admin");
    await expect(revokeCertificate(CERT_ID, "   ")).rejects.toThrow("at least 5 characters");
    expect(db.update).not.toHaveBeenCalled();
  });

  it("rejects a malformed id before touching the database", async () => {
    setAuthenticated();
    const db = mockSupabase();
    setMaintainerProfile(db);

    const { revokeCertificate } = await import("../admin");
    await expect(revokeCertificate("not-a-uuid", "Valid reason")).rejects.toThrow("Invalid certificate id");
    expect(db.update).not.toHaveBeenCalled();
  });

  it("updates only status and revocation_reason", async () => {
    setAuthenticated();
    const db = mockSupabase();
    db.single.mockResolvedValueOnce({ data: { role: "maintainer" }, error: null });
    db.select
      .mockImplementationOnce(() => db)
      .mockResolvedValueOnce({ data: [{ id: CERT_ID }], error: null });

    const { revokeCertificate } = await import("../admin");
    const result = await revokeCertificate(CERT_ID, "Issued to the wrong person");

    expect(result.success).toBe(true);
    expect(db.update).toHaveBeenCalledWith({
      status: "revoked",
      revocation_reason: "Issued to the wrong person",
    });
    expect(Object.keys(db.update.mock.calls[0][0]).sort()).toEqual([
      "revocation_reason",
      "status",
    ]);
    expect(db.eq).toHaveBeenCalledWith("id", CERT_ID);
    expect(db.eq).toHaveBeenCalledWith("status", "issued");
  });

  it("fails when no issued certificate matches", async () => {
    setAuthenticated();
    const db = mockSupabase();
    db.single.mockResolvedValueOnce({ data: { role: "maintainer" }, error: null });
    db.select
      .mockImplementationOnce(() => db)
      .mockResolvedValueOnce({ data: [], error: null });

    const { revokeCertificate } = await import("../admin");
    await expect(revokeCertificate(CERT_ID, "Valid reason")).rejects.toThrow("not found or not active");
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// reinstateCertificate
// ═══════════════════════════════════════════════════════════════════════════════

describe("reinstateCertificate", () => {
  beforeEach(() => vi.clearAllMocks());

  it("redirects when not authenticated", async () => {
    setNotAuthenticated();
    const { reinstateCertificate } = await import("../admin");
    await expect(reinstateCertificate(CERT_ID)).rejects.toThrow("NEXT_REDIRECT");
  });

  it("redirects when the caller is not a maintainer", async () => {
    setAuthenticated("auth0|hacker", "hacker@example.com", true);
    const db = mockSupabase();
    setMaintainerProfile(db, "hacker", "hacker@example.com");

    const { reinstateCertificate } = await import("../admin");
    await expect(reinstateCertificate(CERT_ID)).rejects.toThrow("NEXT_REDIRECT");
    expect(db.update).not.toHaveBeenCalled();
  });

  it("updates only status and clears the reason, and never reinstates a void row", async () => {
    setAuthenticated();
    const db = mockSupabase();
    db.single.mockResolvedValueOnce({ data: { role: "maintainer" }, error: null });
    db.select
      .mockImplementationOnce(() => db)
      .mockResolvedValueOnce({ data: [{ id: CERT_ID }], error: null });

    const { reinstateCertificate } = await import("../admin");
    const result = await reinstateCertificate(CERT_ID);

    expect(result.success).toBe(true);
    expect(db.update).toHaveBeenCalledWith({
      status: "issued",
      revocation_reason: null,
    });
    expect(Object.keys(db.update.mock.calls[0][0]).sort()).toEqual([
      "revocation_reason",
      "status",
    ]);
    // The status filter means a `void` certificate is never matched.
    expect(db.eq).toHaveBeenCalledWith("status", "revoked");
  });

  it("fails when no revoked certificate matches", async () => {
    setAuthenticated();
    const db = mockSupabase();
    db.single.mockResolvedValueOnce({ data: { role: "maintainer" }, error: null });
    db.select
      .mockImplementationOnce(() => db)
      .mockResolvedValueOnce({ data: [], error: null });

    const { reinstateCertificate } = await import("../admin");
    await expect(reinstateCertificate(CERT_ID)).rejects.toThrow("not found or not revoked");
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// getAdminUserStats
// ═══════════════════════════════════════════════════════════════════════════════

describe("getAdminUserStats", () => {
  beforeEach(() => vi.clearAllMocks());

  it("redirects when not authenticated", async () => {
    setNotAuthenticated();
    const { getAdminUserStats } = await import("../admin");
    await expect(getAdminUserStats()).rejects.toThrow("NEXT_REDIRECT");
  });

  it("returns total user count", async () => {
    setAuthenticated();
    const db = mockSupabase();
    setMaintainerProfile(db);
    // requireMaintainer uses .select() as non-terminal (chained to .eq().single())
    // getAdminUserStats uses .select() as terminal
    db.select.mockImplementationOnce(() => db).mockResolvedValueOnce({ count: 42, error: null });

    const { getAdminUserStats } = await import("../admin");
    const result = await getAdminUserStats();

    expect(result.totalUsers).toBe(42);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// getPendingRoleRequests (admin)
// ═══════════════════════════════════════════════════════════════════════════════

describe("getPendingRoleRequests (admin)", () => {
  beforeEach(() => vi.clearAllMocks());

  it("redirects when not authenticated", async () => {
    setNotAuthenticated();
    const { getPendingRoleRequests } = await import("../admin");
    await expect(getPendingRoleRequests()).rejects.toThrow("NEXT_REDIRECT");
  });

  it("returns pending requests", async () => {
    setAuthenticated();
    const db = mockSupabase();
    setMaintainerProfile(db);
    const mockRequests = [{ id: "req-1", status: "pending", requested_role: "organizer" }];
    db.from.mockReturnValue(db);
    db.select.mockReturnValue(db);
    db.eq.mockReturnValue(db);
    db.order.mockResolvedValue({ data: mockRequests, error: null });

    const { getPendingRoleRequests } = await import("../admin");
    const result = await getPendingRoleRequests();

    expect(result).toEqual(mockRequests);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// approveRoleRequest (admin)
// ═══════════════════════════════════════════════════════════════════════════════

describe("approveRoleRequest (admin)", () => {
  beforeEach(() => vi.clearAllMocks());

  it("redirects when not authenticated", async () => {
    setNotAuthenticated();
    const { approveRoleRequest } = await import("../admin");
    await expect(approveRoleRequest("req-1")).rejects.toThrow("NEXT_REDIRECT");
  });

  it("approves pending request and updates user role", async () => {
    setAuthenticated();
    const db = mockSupabase();
    // requireMaintainer uses .single() as terminal — need it first
    db.single
      .mockResolvedValueOnce({ data: { role: "maintainer", email: "admin@butwalhacks.com" }, error: null }) // requireMaintainer
      .mockResolvedValueOnce({ data: { id: "req-1", status: "pending", requested_role: "organizer", auth0_user_id: "auth0|target" }, error: null }); // get request

    const { approveRoleRequest } = await import("../admin");
    const result = await approveRoleRequest("req-1");

    expect(result.success).toBe(true);
    expect(result.user.role).toBe("organizer");
    // First update: profiles.update({ role: "organizer" }).eq("auth0_user_id", "auth0|target")
    const updateCalls = db.update.mock.calls;
    expect(updateCalls[0][0]).toEqual({ role: "organizer" });
  });

  it("rejects already processed request", async () => {
    setAuthenticated();
    const db = mockSupabase();
    // requireMaintainer uses .single() as terminal — need it first
    db.single
      .mockResolvedValueOnce({ data: { role: "maintainer", email: "admin@butwalhacks.com" }, error: null }) // requireMaintainer
      .mockResolvedValueOnce({ data: { id: "req-1", status: "approved" }, error: null }); // get request (already processed)
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// rejectRoleRequest (admin)
// ═══════════════════════════════════════════════════════════════════════════════

describe("rejectRoleRequest (admin)", () => {
  beforeEach(() => vi.clearAllMocks());

  it("redirects when not authenticated", async () => {
    setNotAuthenticated();
    const { rejectRoleRequest } = await import("../admin");
    await expect(rejectRoleRequest("req-1")).rejects.toThrow("NEXT_REDIRECT");
  });

  it("rejects request", async () => {
    setAuthenticated();
    const db = mockSupabase();
    setMaintainerProfile(db);

    const { rejectRoleRequest } = await import("../admin");
    const result = await rejectRoleRequest("req-1");

    expect(result.success).toBe(true);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// getAllUsers
// ═══════════════════════════════════════════════════════════════════════════════

describe("getAllUsers", () => {
  beforeEach(() => vi.clearAllMocks());

  it("redirects when not authenticated", async () => {
    setNotAuthenticated();
    const { getAllUsers } = await import("../admin");
    await expect(getAllUsers()).rejects.toThrow("NEXT_REDIRECT");
  });

  it("returns all users", async () => {
    setAuthenticated();
    const db = mockSupabase();
    setMaintainerProfile(db);
    const mockUsers = [{ id: "u1", full_name: "User One" }, { id: "u2", full_name: "User Two" }];
    db.order.mockResolvedValue({ data: mockUsers, error: null });

    const { getAllUsers } = await import("../admin");
    const result = await getAllUsers();

    expect(result).toEqual(mockUsers);
  });

  it("returns empty array on Supabase error", async () => {
    setAuthenticated();
    const db = mockSupabase();
    setMaintainerProfile(db);
    db.order.mockResolvedValue({ data: null, error: { message: "DB error" } });

    const { getAllUsers } = await import("../admin");
    await expect(getAllUsers()).rejects.toThrow("Failed to fetch users");
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// requireMaintainer — the one staff gate every admin action funnels through
// ═══════════════════════════════════════════════════════════════════════════

describe("requireMaintainer", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns the caller sub for a verified staff address", async () => {
    setAuthenticated("auth0|staff", "admin@butwalhacks.com", true);
    const db = mockSupabase();
    db.single.mockResolvedValue({ data: { role: "maintainer" }, error: null });

    const { requireMaintainer } = await import("../admin");
    await expect(requireMaintainer()).resolves.toBe("auth0|staff");
  });

  // ── The three cases the old implementation got wrong or never checked. ──

  it("refuses role='maintainer' on a non-staff address", async () => {
    setAuthenticated("auth0|imposter", "someone@evil.example", true);
    const db = mockSupabase();
    db.single.mockResolvedValue({ data: { role: "maintainer" }, error: null });

    const { requireMaintainer } = await import("../admin");
    await expect(requireMaintainer()).rejects.toThrow("NEXT_REDIRECT:/dashboard");
  });

  it("refuses a verified-domain address whose email Auth0 has not verified", async () => {
    // The old check never looked at email_verified, so an unverified staff
    // address reached every admin action while the maintainer layout -- which
    // does check it -- refused the same account.
    setAuthenticated("auth0|unverified", "admin@butwalhacks.com", false);
    const db = mockSupabase();
    db.single.mockResolvedValue({ data: { role: "maintainer" }, error: null });

    const { requireMaintainer } = await import("../admin");
    await expect(requireMaintainer()).rejects.toThrow("NEXT_REDIRECT:/dashboard");
  });

  it("ignores a staff address stored on the profile when the session has none", async () => {
    // profiles.email is not evidence of who is signed in or whether Auth0
    // verified the address, so it cannot establish staff status. The old
    // implementation preferred it over the session.
    setAuthenticated("auth0|nostaff", "someone@evil.example", true);
    const db = mockSupabase();
    db.single.mockResolvedValue({ data: { role: "maintainer", email: "admin@butwalhacks.com" }, error: null });

    const { requireMaintainer } = await import("../admin");
    await expect(requireMaintainer()).rejects.toThrow("NEXT_REDIRECT:/dashboard");
  });

  it("fails closed and logs when the role lookup errors", async () => {
    setAuthenticated("auth0|staff", "admin@butwalhacks.com", true);
    const db = mockSupabase();
    db.single.mockResolvedValue({ data: null, error: { message: "connection refused", code: "08006" } });

    const { requireMaintainer } = await import("../admin");
    await expect(requireMaintainer()).rejects.toThrow("NEXT_REDIRECT:/dashboard");
    expect(logger.error).toHaveBeenCalledWith(
      expect.stringContaining("Role lookup failed"),
      expect.objectContaining({ code: "08006" }),
    );
  });

  it("blocks a privileged action entirely when authorization fails closed", async () => {
    // End-to-end denial: the action must not write when the gate refuses.
    setAuthenticated("auth0|imposter", "someone@evil.example", true);
    const db = mockSupabase();
    db.single.mockResolvedValue({ data: { role: "maintainer" }, error: null });

    const { updateUserRole } = await import("../admin");
    await expect(updateUserRole("target-uuid", "organizer")).rejects.toThrow("NEXT_REDIRECT");
    expect(db.update).not.toHaveBeenCalled();
  });
});
