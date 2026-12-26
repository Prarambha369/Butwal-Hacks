// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";

const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import LinkedAccounts from "../linked-accounts";
import ProfileOnboardingGuide from "../profile-onboarding-guide";

const ROWS = [
  { provider: "github", connection: "github", user_id: "42", email: "asha@example.com", name: "ashag", linked_at: "" },
  { provider: "linkedin", connection: "linkedin", user_id: "", email: "asha@example.com", name: "Asha Gurung", linked_at: "" },
];

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("LinkedAccounts", () => {
  it("offers Disconnect in plain sight, and says so when an account cannot be disconnected", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ linkedAccounts: ROWS })));
    render(<LinkedAccounts />);

    const button = await screen.findByRole("button", { name: /^Disconnect GitHub/ });
    expect(button).toHaveTextContent("Disconnect");
    expect(button.className).not.toMatch(/opacity-0/);
    expect(screen.queryByRole("button", { name: /^Disconnect LinkedIn/ })).toBeNull();
    expect(screen.getByText(/can't be disconnected right now/i)).toBeInTheDocument();
  });

  it("sends the id, removes the row and refreshes the guide", async () => {
    const fetchMock = vi.fn(async (url: string, _init?: RequestInit) =>
      Response.json(url.endsWith("/status") ? { linkedAccounts: ROWS } : { success: true, message: "GitHub disconnected successfully." }),
    );
    vi.stubGlobal("fetch", fetchMock);
    render(<LinkedAccounts />);
    fireEvent.click(await screen.findByRole("button", { name: /^Disconnect GitHub/ }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Disconnect GitHub" }));

    await waitFor(() => expect(screen.queryByText("ashag")).toBeNull());
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toEqual({ provider: "github", user_id: "42" });
    expect(refresh).toHaveBeenCalledOnce();
  });
});

describe("ProfileOnboardingGuide", () => {
  const guide = (props: Partial<Parameters<typeof ProfileOnboardingGuide>[0]>) =>
    render(<ProfileOnboardingGuide fullName="Asha Gurung" bio="" avatarUrl="" socials={{}} connectedProviders={[]} bhId="BH-1" {...props} />);

  it.each([
    ["a connected GitHub account", { connectedProviders: ["auth0", "github"] }, true],
    ["a connected LinkedIn account", { connectedProviders: ["linkedin"] }, true],
    ["a portfolio link", { socials: { website: "https://example.com" } }, true],
    ["only a Google account", { connectedProviders: ["google-oauth2"] }, false],
    ["nothing", {}, false],
  ])("with %s, the Link accounts step is done: %s", (_label, props, done) => {
    guide(props);
    const link = screen.queryByRole("link", { name: /Link accounts/ });
    if (done) expect(link).toBeNull();
    else expect(link).toHaveAttribute("href", "#linked-accounts");
  });

  it("links every unfinished step to its place on the page, and no finished one", () => {
    guide({});
    expect(screen.getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(["#profile-avatar", "#profile-bio", "#linked-accounts"]);
  });
});
