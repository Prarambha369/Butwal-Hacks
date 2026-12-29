// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import type { VerifiedCertificate, VerifiedMarker } from "@/lib/verify/resolve";
import { CertificateView } from "../certificate-view";
import { MarkerView } from "../marker-view";

afterEach(cleanup);

const person = (id: string, full_name: string, is_listed: boolean) => ({ id, full_name, bh_id: `BH-${id}`, is_listed });
const certificate = (is_listed: boolean): VerifiedCertificate => ({
  id: "c1", issue_date: "2026-01-17", created_at: "2026-01-17", status: "issued",
  profile: person("1", "Asha K", is_listed), events: { id: "e", title: "HackDay Butwal" },
});
const marker = (issuer: VerifiedMarker["issuer"]): VerifiedMarker => ({
  id: "m1", title: "Winner", type: "achievement", is_revoked: false, created_at: "2026-01-17",
  profile: person("1", "Asha K", false), issuer, events: null,
});

describe("checking a credential of a member with a private profile", () => {
  it("still proves the certificate: name, event, status and ID, but no BH-ID and no profile link", () => {
    render(<CertificateView certificate={certificate(false)} />);
    for (const text of ["Asha K", "Active / Verified", "c1"]) expect(screen.getByText(text)).toBeInTheDocument();
    expect(screen.getAllByText("HackDay Butwal").length).toBeGreaterThan(0);
    expect(screen.queryByText("BH-1")).toBeNull();
  });

  it("links to the profile when it is public", () => {
    render(<CertificateView certificate={certificate(true)} />);
    expect(screen.getByRole("link", { name: "BH-1" })).toHaveAttribute("href", "/p/BH-1");
  });

  it("hides a private organizer's name, and never says an organizer issued a self-uploaded marker", () => {
    render(<MarkerView marker={marker(person("2", "Bina T", false))} />);
    expect(screen.getByText("A Butwal Hacks organizer")).toBeInTheDocument();
    expect(screen.queryByText("Bina T")).toBeNull();
    cleanup();
    render(<MarkerView marker={marker(person("1", "Asha K", false))} />);
    expect(screen.getAllByText("Asha K")).toHaveLength(2);
    expect(screen.queryByText("A Butwal Hacks organizer")).toBeNull();
  });

  it("shows certificate number, award, team name, and issue date, and keeps revoked state", () => {
    render(
      <CertificateView
        certificate={{
          ...certificate(false),
          certificate_number: "BH-HD26-7K4QXM",
          award: "1st Prize",
          team_name: "Team Aurora",
          status: "revoked",
        }}
      />,
    );
    expect(screen.getByText("Certificate of Achievement")).toBeInTheDocument();
    expect(screen.getByText("BH-HD26-7K4QXM")).toBeInTheDocument();
    expect(screen.getByText("1st Prize")).toBeInTheDocument();
    expect(screen.getByText("Team Aurora")).toBeInTheDocument();
    expect(screen.getByText("Revoked")).toBeInTheDocument();
    expect(screen.queryByText("BH-1")).toBeNull();
    expect(screen.queryByRole("link", { name: /View or print certificate/i })).toBeNull();
  });
});
