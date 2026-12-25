import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/utils/supabase", () => ({ createServiceClient: vi.fn() }));
vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn() } }));
vi.mock("@/lib/profile-resolver", () => ({ resolveProfileId: vi.fn() }));
vi.mock("@/lib/cache", () => ({ bustCache: vi.fn().mockResolvedValue(undefined) }));
// The claim page calls this while rendering, where Next refuses to revalidate.
vi.mock("next/cache", () => ({ revalidatePath: () => { throw new Error("can't be called during render"); } }));

import { createServiceClient } from "@/utils/supabase";
import { resolveProfileId } from "@/lib/profile-resolver";

const mockedCreateServiceClient = createServiceClient as any;
const mockedResolveProfileId = resolveProfileId as any;

function buildMockDb() {
  const db: Record<string, any> = {};
  const methods = ["from", "select", "eq", "not", "update", "single", "maybeSingle", "insert"];
  for (const m of methods) db[m] = vi.fn(() => db);
  return db;
}

// ═══════════════════════════════════════════════════════════════════════════════
// claimTrustMarker
// ═══════════════════════════════════════════════════════════════════════════════

describe("claimTrustMarker", () => {
  beforeEach(() => vi.clearAllMocks());

  it("claims a marker with valid token", async () => {
    mockedResolveProfileId.mockResolvedValue("prof-1");
    const db = buildMockDb();
    mockedCreateServiceClient.mockReturnValue(db);

    db.maybeSingle.mockResolvedValueOnce({
      data: {
        token: "valid-token",
        is_claimed: false,
        expires_at: "2099-01-01T00:00:00Z",
        trust_markers: { id: "marker-1" },
      },
      error: null,
    });
    // First select reads the token; the second returns the row the update claimed.
    db.select.mockImplementationOnce(() => db).mockResolvedValueOnce({ data: [{ id: "marker-1" }], error: null });
    db.single.mockResolvedValueOnce({ data: { bh_id: "BH-24-001" }, error: null });

    const { claimTrustMarker } = await import("../issue-marker");
    const result = await claimTrustMarker("valid-token");

    expect(result.success).toBe(true);
  });

  it("returns error for invalid token", async () => {
    mockedResolveProfileId.mockResolvedValue("prof-1");
    const db = buildMockDb();
    mockedCreateServiceClient.mockReturnValue(db);

    db.maybeSingle.mockResolvedValue({ data: null, error: null });

    const { claimTrustMarker } = await import("../issue-marker");
    const result = await claimTrustMarker("bad-token");

    expect(result.success).toBe(false);
    expect(result.error).toContain("Invalid or expired claim token");
  });
});
