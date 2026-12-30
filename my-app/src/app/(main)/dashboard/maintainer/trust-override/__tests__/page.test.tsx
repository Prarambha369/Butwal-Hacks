// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { createServiceClient } from "@/utils/supabase";
import TrustOverridePage from "../page";

const panelProps = vi.hoisted(() => ({
  current: null as { markers: unknown[]; certificates: unknown[] } | null,
}));

vi.mock("@/lib/actions/admin", () => ({
  requireMaintainer: vi.fn(async () => "auth0|maintainer"),
}));
vi.mock("@/utils/supabase", () => ({ createServiceClient: vi.fn() }));
vi.mock("@/components/dashboard/maintainer/trust-override-panel", () => ({
  default: (props: { markers: unknown[]; certificates: unknown[] }) => {
    panelProps.current = props;
    return null;
  },
}));

type CertRow = Record<string, unknown> & { id: string; issue_date: string };

/** PostgREST-like client that slices `range()` and counts only when asked. */
function makeClient(options: {
  markers?: unknown[];
  markerError?: { message: string } | null;
  certificates?: CertRow[];
  certificateError?: { message: string } | null;
  suppressCount?: boolean;
}) {
  const calls = {
    orders: [] as Array<[string, unknown]>,
    ranges: [] as Array<[number, number]>,
  };

  const client = {
    from(table: string) {
      if (table === "trust_markers") {
        const query: Record<string, unknown> = {
          select: () => query,
          order: () => query,
          then: (done: (value: unknown) => void) =>
            done({ data: options.markers ?? [], error: options.markerError ?? null }),
        };
        return query;
      }
      if (table === "certificates") {
        const all = options.certificates ?? [];
        let askedCount = false;
        let from = 0;
        let to = all.length - 1;
        const query: Record<string, unknown> = {
          select: (_cols?: string, opts?: { count?: string }) => {
            if (opts?.count === "exact") askedCount = true;
            return query;
          },
          order: (column: string, opts?: unknown) => {
            calls.orders.push([column, opts]);
            return query;
          },
          range: (f: number, t: number) => {
            calls.ranges.push([f, t]);
            from = f;
            to = t;
            return query;
          },
          then: (done: (value: unknown) => void) => {
            if (options.certificateError) {
              done({ data: null, error: options.certificateError, count: null });
              return;
            }
            const data = all.slice(from, to + 1);
            done({
              data,
              error: null,
              count: askedCount && !options.suppressCount ? all.length : null,
            });
          },
        };
        return query;
      }
      throw new Error(`Unexpected table: ${table}`);
    },
  };

  return { client, calls };
}

function certRow(index: number): CertRow {
  return {
    id: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
    certificate_number: `BH-HD26-${String(index).padStart(4, "0")}`,
    award: "Winner",
    team_name: "Team",
    issue_date: "2026-12-26T06:00:00.000Z",
    status: "issued",
    revocation_reason: null,
    created_at: "2026-12-26T06:00:00.000Z",
    profile: { full_name: `Holder ${index}`, bh_id: `BH-26-${index}` },
    events: { title: "HackDay Butwal" },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  panelProps.current = null;
});

afterEach(cleanup);

describe("TrustOverridePage", () => {
  it("throws when the trust marker query fails instead of showing an empty list", async () => {
    const { client } = makeClient({ markerError: { message: "markers down" } });
    vi.mocked(createServiceClient).mockReturnValue(client as never);

    await expect(TrustOverridePage()).rejects.toThrow(/Could not load trust markers/);
  });

  it("throws when the certificate query fails instead of showing an empty list", async () => {
    const { client } = makeClient({ certificateError: { message: "certs down" } });
    vi.mocked(createServiceClient).mockReturnValue(client as never);

    await expect(TrustOverridePage()).rejects.toThrow(
      /Could not read certificates: certs down/,
    );
  });

  it("throws when the certificate count is unusable", async () => {
    const { client } = makeClient({ certificates: [certRow(1)], suppressCount: true });
    vi.mocked(createServiceClient).mockReturnValue(client as never);

    await expect(TrustOverridePage()).rejects.toThrow(
      /Could not verify how many certificates exist/,
    );
  });

  it("loads certificates past the 1,000-row cap in bounded, stable pages", async () => {
    const rows = Array.from({ length: 1001 }, (_, index) => certRow(index + 1));
    const { client, calls } = makeClient({ certificates: rows });
    vi.mocked(createServiceClient).mockReturnValue(client as never);

    render(await TrustOverridePage());

    expect(panelProps.current?.certificates).toHaveLength(1001);
    expect(calls.ranges).toEqual([
      [0, 499],
      [500, 999],
      [1000, 1499],
    ]);
    for (let page = 0; page < calls.ranges.length; page++) {
      expect(calls.orders.slice(page * 2, page * 2 + 2)).toEqual([
        ["issue_date", { ascending: false }],
        ["id", { ascending: true }],
      ]);
    }
  });
});
