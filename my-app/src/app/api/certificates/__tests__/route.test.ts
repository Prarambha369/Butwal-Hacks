import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth0", () => ({ auth0: { getSession: vi.fn() } }));
vi.mock("@/utils/supabase", () => ({ createServiceClient: vi.fn() }));
vi.mock("@/lib/rate-limiter", () => ({ withRateLimit: vi.fn((handler) => handler) }));

import { auth0 } from "@/lib/auth0";
import { createServiceClient } from "@/utils/supabase";
import { GET } from "../route";

const getSession = auth0.getSession as unknown as ReturnType<typeof vi.fn>;
const mockedCreateServiceClient = createServiceClient as unknown as ReturnType<typeof vi.fn>;

type Filters = Record<string, Array<[string, unknown]>>;

function db(profile: { id: string; is_claimed?: boolean } | null, certificates: unknown[] = []) {
  const filters: Filters = {};
  const selects: Record<string, string[]> = {};
  const rangeArgs: number[][] = [];
  let certificateQueries = 0;

  mockedCreateServiceClient.mockReturnValue({
    from: (table: string) => {
      const q = {
        select: (columns = "*") => {
          (selects[table] ??= []).push(columns);
          return q;
        },
        eq: (column: string, value: unknown) => {
          (filters[table] ??= []).push([column, value]);
          return q;
        },
        maybeSingle: async () => ({ data: table === "profiles" ? profile : null, error: null }),
        range: async (from: number, to: number) => {
          if (table === "certificates") {
            certificateQueries++;
            rangeArgs.push([from, to]);
          }
          return { data: table === "certificates" ? certificates : null, error: null };
        },
      };
      return q;
    },
  });

  return { filters, selects, rangeArgs, certificateQueries: () => certificateQueries };
}

const request = () => new Request("https://app.butwalhacks.com/api/certificates");

beforeEach(() => vi.clearAllMocks());

describe("GET /api/certificates", () => {
  it("is 401 when signed out", async () => {
    getSession.mockResolvedValue(null);
    expect((await GET(request())).status).toBe(401);
  });

  it("filters certificates by the caller's profile_id, not auth0_user_id", async () => {
    getSession.mockResolvedValue({ user: { sub: "auth0|claimed" } });
    const cert = {
      id: "cert-1",
      profile_id: "profile-1",
      // Issued before the person claimed the profile, so the copied login id
      // was never written.
      auth0_user_id: null,
    };
    const mock = db({ id: "profile-1", is_claimed: true }, [cert]);

    const res = await GET(request());
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.certificates).toEqual([cert]);
    expect(mock.filters.profiles).toEqual([["auth0_user_id", "auth0|claimed"]]);
    expect(mock.filters.certificates).toEqual([["profile_id", "profile-1"]]);
    expect(mock.filters.certificates?.map(([column]) => column)).not.toContain(
      "auth0_user_id",
    );
    // The maintainer-only revocation reason must never be selected for a holder.
    expect(mock.selects.certificates?.[0]).not.toContain("*");
    expect(mock.selects.certificates?.[0]).not.toContain("revocation_reason");
  });

  it("returns an empty list without querying certificates when no profile exists", async () => {
    getSession.mockResolvedValue({ user: { sub: "auth0|no-profile" } });
    const mock = db(null, [{ id: "cert-1" }]);

    const res = await GET(request());
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.certificates).toEqual([]);
    expect(mock.certificateQueries()).toBe(0);
  });
});
