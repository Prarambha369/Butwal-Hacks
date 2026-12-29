// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { createServiceClient } from "@/utils/supabase";
import CertificatesPage from "../page";

vi.mock("@/lib/auth0", () => ({ auth0: { getSession: async () => ({ user: { sub: "auth0|1" } }) } }));
vi.mock("@/utils/supabase", () => ({ createServiceClient: vi.fn() }));
vi.mock("@/app/verify/[markerId]/certificate-preview", () => ({
  CertificatePreview: ({ label }: { label: string }) => <div role="img" aria-label={label} />,
}));

afterEach(cleanup);

const row = {
  id: "c1", certificate_number: "BH-HD26-TEST01", award: "1st Prize", team_name: "Aurora",
  design: "hackday-2026", issue_date: "2026-12-26T06:00:00Z", status: "issued", events: { title: "HackDay Butwal" },
};

async function show(certificates: object[], markers: { title: string }[] = [], error: object | null = null) {
  const results: Record<string, object> = {
    profiles: { data: { id: "p1", full_name: "Asha" }, error: null },
    certificates: { data: certificates, error },
    trust_markers: { data: markers, error: null },
  };
  vi.mocked(createServiceClient).mockReturnValue({
    from: (table: string) => {
      const query: Record<string, unknown> = { then: (done: (value: object) => void) => done(results[table]) };
      for (const method of ["select", "eq", "order"]) query[method] = () => query;
      query.maybeSingle = async () => results[table];
      return query;
    },
  } as unknown as ReturnType<typeof createServiceClient>);
  render(await CertificatesPage());
}

describe("dashboard certificates page", () => {
  it("shows a certificate with its preview and actions, and nothing about achievements", async () => {
    await show([row]);
    expect(screen.getByRole("heading", { level: 1, name: "Your certificates" })).toBeInTheDocument();
    expect(screen.getByRole("img")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View" })).toHaveAttribute("href", "/verify/BH-HD26-TEST01");
    expect(screen.getByRole("link", { name: "Download PDF" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Add to LinkedIn/ })).toBeInTheDocument();
    expect(screen.queryByText(/achievement|credentials|Badges|no certificates/i)).toBeNull();
  });

  it("says a revoked certificate is revoked and offers only View", async () => {
    await show([{ ...row, status: "revoked" }]);
    expect(screen.getByText("Revoked. This certificate is no longer valid.")).toBeInTheDocument();
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.getAllByRole("link")).toHaveLength(1);
  });

  it("lists only earned badges", async () => {
    await show([], [{ title: "First Ship" }]);
    expect(screen.getByRole("heading", { level: 2, name: "Badges" })).toBeInTheDocument();
    expect(screen.getByText("First Ship.")).toBeInTheDocument();
    expect(screen.queryByText(/Squad Leader|no certificates/)).toBeNull();
  });

  it("has one empty state, and keeps the load failure message", async () => {
    await show([]);
    expect(screen.getByText(/You have no certificates yet/)).toBeInTheDocument();
    cleanup();
    await show([], [], { message: "down" });
    expect(screen.getByText(/couldn't load your certificates/)).toBeInTheDocument();
  });
});
