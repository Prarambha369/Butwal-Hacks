// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PublicProfile } from "@/lib/profile-public";

const mocks = vi.hoisted(() => ({ user: null as unknown, own: true }));
vi.mock("@/components/auth-user-provider", () => ({ useAuthUser: () => ({ user: mocks.user }) }));
vi.mock("@/lib/actions/profile", () => ({ isOwnProfile: async () => mocks.own }));
vi.mock("@/lib/actions/generate-profile-summary", () => ({ generateProfileSummary: vi.fn(), removeProfileSummary: vi.fn() }));
vi.mock("@/lib/actions/photos", () => ({ addEventPhotos: vi.fn() }));
vi.mock("@/components/cloudinary-upload", () => ({ CloudinaryUpload: () => null }));

import ProfileClient from "../profile-client";

const profile: PublicProfile = {
  id: "a", bhId: "BH-26-017", name: "Asha Thapa", role: "hacker", bio: "", avatarUrl: null, bannerUrl: null,
  socials: [], aiSummary: null, events: [], projects: [], photos: [], markers: [],
  certificates: [{ event: "HackDay Butwal", award: null, claimed: false, href: null }],
};

afterEach(() => {
  cleanup();
  mocks.user = null;
  mocks.own = true;
});

const OWNER_ONLY = [/create summary/i, /verify anywhere/i, /add photos from|you can add photos/i, /show up here/i];

describe("public profile", () => {
  it("shows a visitor no owner control, empty section or zero count", () => {
    render(<ProfileClient profile={profile} />);
    for (const text of [...OWNER_ONLY, /ai summary/i, /achievements/i, /\b0 /]) expect(screen.queryByText(text)).toBeNull();
    expect(screen.getByText("1 certificate")).toBeTruthy();
    expect(screen.getByText("Not claimed yet")).toBeTruthy();
    expect(screen.queryByRole("link", { name: /view certificate/i })).toBeNull();
    expect(screen.getByText("AT")).toBeTruthy();
  });

  it("gives the owner the controls and hints", async () => {
    mocks.user = { sub: "auth0|a" };
    render(<ProfileClient profile={profile} />);
    expect(await screen.findByText(/create summary/i)).toBeTruthy();
    for (const text of OWNER_ONLY) expect(screen.getAllByText(text).length).toBeGreaterThan(0);
  });

  it("treats another signed-in member as a visitor", async () => {
    mocks.user = { sub: "auth0|b" };
    mocks.own = false;
    render(<ProfileClient profile={profile} />);
    await Promise.resolve();
    expect(screen.queryByText(/create summary/i)).toBeNull();
  });
});
