import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/lib/auth0", () => ({ auth0: { getSession: vi.fn() } }));
vi.mock("@/utils/supabase", () => ({ createServiceClient: vi.fn() }));

import { auth0 } from "@/lib/auth0";
import { createServiceClient } from "@/utils/supabase";
import AchievementsPage from "../page";

type QueryCall = { table: string; column: string; value: unknown };

const eqs: QueryCall[] = [];

const CERTIFICATES = [
  {
    id: "cert-mine",
    profile_id: "profile-me",
    // Issued before the person claimed the profile, so the copied login id was
    // never written. The page must find it through profile_id.
    auth0_user_id: null,
    status: "issued",
    issue_date: "2026-12-01T10:00:00Z",
    events: { title: "Butwal Hackday" },
  },
  {
    id: "cert-other",
    profile_id: "profile-other",
    auth0_user_id: null,
    status: "issued",
    issue_date: "2026-12-01T10:00:00Z",
    events: { title: "Someone Else Event" },
  },
];

function mockDb(
  profileResult: { data: { id: string } | null; error: { message: string } | null } = {
    data: { id: "profile-me" },
    error: null,
  },
) {
  vi.mocked(createServiceClient).mockReturnValue({
    from(table: string) {
      if (table === "profiles") {
        const q = {
          select: () => q,
          eq: (column: string, value: unknown) => {
            eqs.push({ table, column, value });
            return q;
          },
          maybeSingle: async () => profileResult,
        };
        return q;
      }
      if (table === "certificates") {
        const filters: Array<[string, unknown]> = [];
        const q = {
          select: () => q,
          eq: (column: string, value: unknown) => {
            eqs.push({ table, column, value });
            filters.push([column, value]);
            return q;
          },
          order: () =>
            Promise.resolve({
              data: CERTIFICATES.filter((row) =>
                filters.every(
                  ([column, value]) =>
                    (row as Record<string, unknown>)[column] === value,
                ),
              ),
              error: null,
            }),
        };
        return q;
      }
      if (table === "trust_markers") {
        const q = {
          select: () => q,
          eq: () => Promise.resolve({ data: [{ title: "First Ship" }], error: null }),
        };
        return q;
      }
      throw new Error(`Unexpected table: ${table}`);
    },
  } as never);
}

beforeEach(() => {
  vi.clearAllMocks();
  eqs.length = 0;
  mockDb();
  vi.mocked(auth0.getSession).mockResolvedValue({
    user: { sub: "auth0|me" },
  } as never);
});

describe("dashboard certificates page", () => {
  it("lists a certificate found by profile_id with a null auth0_user_id, and not another profile's", async () => {
    const html = renderToStaticMarkup(await AchievementsPage());

    expect(eqs).toContainEqual({
      table: "certificates",
      column: "profile_id",
      value: "profile-me",
    });
    expect(html).toContain("Butwal Hackday");
    expect(html).toContain('href="/verify/cert-mine"');
    expect(html).toContain('href="/api/certificates/cert-mine/pdf"');
    expect(html).toContain("Issued");
    expect(html).not.toContain("Someone Else Event");
    expect(html).not.toContain("cert-other");
  });

  it("shows the unavailable message when the profile lookup fails", async () => {
    mockDb({ data: null, error: { message: "boom" } });

    const html = renderToStaticMarkup(await AchievementsPage());

    expect(html).toContain("We couldn&#x27;t load your certificates right now. Please try again later.");
    expect(eqs.some((call) => call.table === "certificates")).toBe(false);
  });

  it("shows the certificate number and links by it when present", async () => {
    const numbered = [
      {
        id: "cert-numbered",
        profile_id: "profile-me",
        certificate_number: "BH-HD26-7K4QXM",
        status: "issued",
        issue_date: "2026-01-17T06:00:00Z",
        events: { title: "HackDay Butwal" },
      },
    ];
    vi.mocked(createServiceClient).mockReturnValue({
      from(table: string) {
        if (table === "profiles") {
          const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: { id: "profile-me" }, error: null }) };
          return q;
        }
        if (table === "certificates") {
          const q = { select: () => q, eq: () => q, order: () => Promise.resolve({ data: numbered, error: null }) };
          return q;
        }
        if (table === "trust_markers") {
          const q = { select: () => q, eq: () => Promise.resolve({ data: [], error: null }) };
          return q;
        }
        throw new Error(`Unexpected table: ${table}`);
      },
    } as never);

    const html = renderToStaticMarkup(await AchievementsPage());
    expect(html).toContain("BH-HD26-7K4QXM");
    expect(html).toContain('href="/verify/BH-HD26-7K4QXM"');
    expect(html).toContain('href="/api/certificates/BH-HD26-7K4QXM/pdf"');
    expect(html).toContain("Add to LinkedIn");
    expect(html).toContain("https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME");
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it("omits Add to LinkedIn and Download PDF for a revoked certificate", async () => {
    const revoked = [
      {
        id: "cert-revoked",
        profile_id: "profile-me",
        certificate_number: "BH-HD26-M2XTR8",
        award: "1st Prize",
        status: "revoked",
        issue_date: "2026-01-17T06:00:00Z",
        events: { title: "HackDay Butwal" },
      },
    ];
    vi.mocked(createServiceClient).mockReturnValue({
      from(table: string) {
        if (table === "profiles") {
          const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: { id: "profile-me" }, error: null }) };
          return q;
        }
        if (table === "certificates") {
          const q = { select: () => q, eq: () => q, order: () => Promise.resolve({ data: revoked, error: null }) };
          return q;
        }
        if (table === "trust_markers") {
          const q = { select: () => q, eq: () => Promise.resolve({ data: [], error: null }) };
          return q;
        }
        throw new Error(`Unexpected table: ${table}`);
      },
    } as never);

    const html = renderToStaticMarkup(await AchievementsPage());
    expect(html).toContain("Revoked");
    expect(html).not.toContain("Add to LinkedIn");
    expect(html).not.toContain("Download PDF");
    expect(html).not.toContain("linkedin.com/profile/add");
  });
});
