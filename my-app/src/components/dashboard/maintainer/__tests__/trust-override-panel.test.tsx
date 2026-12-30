// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const h = vi.hoisted(() => ({
  revokeTrustMarker: vi.fn(async () => ({ success: true })),
  reinstateTrustMarker: vi.fn(async () => ({ success: true })),
  revokeCertificate: vi.fn(async () => ({ success: true })),
  reinstateCertificate: vi.fn(async () => ({ success: true })),
  refresh: vi.fn(),
}));

vi.mock("@/lib/actions/admin", () => ({
  revokeTrustMarker: h.revokeTrustMarker,
  reinstateTrustMarker: h.reinstateTrustMarker,
  revokeCertificate: h.revokeCertificate,
  reinstateCertificate: h.reinstateCertificate,
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: h.refresh }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import TrustOverridePanel from "@/components/dashboard/maintainer/trust-override-panel";

const marker = {
  id: "marker-1",
  profile_id: "p1",
  issuer_id: "i1",
  event_id: null,
  type: "winner",
  title: "Marker Title",
  description: "Marker description",
  is_revoked: false,
  revocation_reason: null,
  crypto_signature: null,
  created_at: "2026-01-10T00:00:00.000Z",
  holder_name: "Marker Holder",
  holder_bh_id: "BH-26-001",
  issuer_name: "Issuer",
};

const certificate = {
  id: "cert-1",
  certificate_number: "BH-WINTER-ABC234",
  award: "1st Prize",
  team_name: "Team Alpha",
  issue_date: "2026-01-15T00:00:00.000Z",
  status: "issued",
  revocation_reason: null,
  created_at: "2026-01-15T00:00:00.000Z",
  holder_name: "Cert Holder",
  holder_bh_id: "BH-26-002",
  event_title: "Winter Hackathon",
};

const revokedCertificate = {
  ...certificate,
  id: "cert-2",
  certificate_number: "BH-WINTER-XYZ789",
  status: "revoked",
  revocation_reason: "Issued in error",
  event_title: "Spring Hackathon",
};

const voidCertificate = {
  ...certificate,
  id: "cert-3",
  certificate_number: "BH-WINTER-VOID01",
  status: "void",
  event_title: "Voided Hackathon",
};

function statValue(label: "Total" | "Active" | "Revoked") {
  return screen.getByText(label, { selector: "p" }).previousElementSibling?.textContent;
}

afterEach(cleanup);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("TrustOverridePanel certificates", () => {
  it("lists certificates beside markers with all key fields", () => {
    render(<TrustOverridePanel markers={[marker]} certificates={[certificate]} />);

    expect(screen.getByText("Marker Title")).toBeTruthy();
    expect(screen.getByText("Certificate")).toBeTruthy();
    expect(screen.getByText("Winter Hackathon")).toBeTruthy();
    expect(screen.getByText("BH-WINTER-ABC234")).toBeTruthy();
    expect(screen.getByText("1st Prize")).toBeTruthy();
    expect(screen.getByText(/Cert Holder/)).toBeTruthy();
    expect(screen.getByText(/BH-26-002/)).toBeTruthy();
    expect(screen.getAllByText("Active").length).toBeGreaterThan(0);
  });

  it("finds certificates by name, BH-ID, and certificate number", () => {
    render(<TrustOverridePanel markers={[marker]} certificates={[certificate]} />);
    const input = screen.getByLabelText("Search trust markers and certificates");

    fireEvent.change(input, { target: { value: "Cert Holder" } });
    expect(screen.getByText("Winter Hackathon")).toBeTruthy();
    expect(screen.queryByText("Marker Title")).toBeNull();

    fireEvent.change(input, { target: { value: "BH-26-002" } });
    expect(screen.getByText("Winter Hackathon")).toBeTruthy();

    fireEvent.change(input, { target: { value: "BH-WINTER-ABC234" } });
    expect(screen.getByText("BH-WINTER-ABC234")).toBeTruthy();
    expect(screen.queryByText("BH-WINTER-XYZ789")).toBeNull();
  });

  it("filters by type", () => {
    render(
      <TrustOverridePanel
        markers={[marker]}
        certificates={[certificate, revokedCertificate]}
      />,
    );
    const select = screen.getByLabelText("Filter by type");

    fireEvent.change(select, { target: { value: "certificate" } });
    expect(screen.queryByText("Marker Title")).toBeNull();
    expect(screen.getAllByText("Winter Hackathon").length).toBeGreaterThan(0);

    fireEvent.change(select, { target: { value: "marker" } });
    expect(screen.getByText("Marker Title")).toBeTruthy();
    expect(screen.queryByText("Winter Hackathon")).toBeNull();
  });

  it("revokes a certificate with a reason", async () => {
    render(<TrustOverridePanel markers={[]} certificates={[certificate]} />);

    fireEvent.click(screen.getByRole("button", { name: /revoke/i }));
    fireEvent.change(screen.getByPlaceholderText(/Explain why/i), {
      target: { value: "Issued in error" },
    });
    fireEvent.click(screen.getByRole("button", { name: /confirm revocation/i }));

    await waitFor(() => {
      expect(h.revokeCertificate).toHaveBeenCalledWith("cert-1", "Issued in error");
    });
  });

  it("reinstates a revoked certificate", async () => {
    render(<TrustOverridePanel markers={[]} certificates={[revokedCertificate]} />);

    expect(screen.getAllByText("Revoked").length).toBeGreaterThan(0);
    expect(screen.getByText(/Issued in error/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /reinstate/i }));
    fireEvent.click(screen.getByRole("button", { name: /confirm reinstate/i }));

    await waitFor(() => {
      expect(h.reinstateCertificate).toHaveBeenCalledWith("cert-2");
    });
  });

  it("shows a void certificate as Void, not active, and with no action button", () => {
    render(
      <TrustOverridePanel
        markers={[]}
        certificates={[certificate, voidCertificate]}
      />,
    );

    expect(screen.getByText("Voided Hackathon")).toBeTruthy();
    expect(screen.getAllByText("Void").length).toBeGreaterThan(0);
    expect(statValue("Total")).toBe("2");
    expect(statValue("Active")).toBe("1");
    expect(statValue("Revoked")).toBe("0");
    // Only the issued certificate can be revoked; the void one has no button.
    expect(screen.getAllByRole("button", { name: /revoke/i })).toHaveLength(1);
    expect(screen.queryByRole("button", { name: /reinstate/i })).toBeNull();
  });

  it("offers Revoke only for issued and Reinstate only for revoked certificates", () => {
    render(
      <TrustOverridePanel
        markers={[]}
        certificates={[certificate, revokedCertificate, voidCertificate]}
      />,
    );

    expect(screen.getAllByRole("button", { name: /revoke/i })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: /reinstate/i })).toHaveLength(1);
    expect(statValue("Total")).toBe("3");
    expect(statValue("Active")).toBe("1");
    expect(statValue("Revoked")).toBe("1");
  });
});
