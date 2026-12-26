// @vitest-environment happy-dom

import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import path from "node:path";
import "@testing-library/jest-dom/vitest";

vi.mock("next/image", () => ({
  // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
  default: ({ priority: _priority, ...props }: Record<string, unknown>) => <img {...(props as object)} />,
}));

import Navbar from "../sections/Navbar";
import { AuthUserProvider } from "../auth-user-provider";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function signedOutSlot() {
  return screen.getByTestId("nav-signed-out");
}

describe("Skip to content", () => {
  it("is the bar's first link, and both layouts with the bar have its target once", () => {
    render(
      <AuthUserProvider>
        <Navbar />
      </AuthUserProvider>,
    );
    const first = screen.getAllByRole("link")[0];
    expect(first).toHaveTextContent("Skip to content");
    expect(first).toHaveAttribute("href", "#main-content");
    for (const file of ["(main)/layout.tsx", "page.tsx"]) {
      const source = readFileSync(path.join(__dirname, "../../app", file), "utf8");
      expect(source.match(/<main id="main-content" tabIndex=\{-1\}/g), file).toHaveLength(1);
    }
    expect(readFileSync(path.join(__dirname, "../../app/layout.tsx"), "utf8")).not.toContain("main-content");
  });
});

describe("Navbar auth slot", () => {
  it("ships clickable Sign in / Sign up in the server-rendered HTML", () => {
    const html = renderToStaticMarkup(
      <AuthUserProvider>
        <Navbar />
      </AuthUserProvider>,
    );
    expect(html).toMatch(/class="bh-btn-ghost text-sm"><svg[^]*?Sign In<\/a>/);
    expect(html).toMatch(/class="bh-btn-primary text-sm !px-5">Sign Up<\/a>/);
    // The old loading shell rendered them invisible and unfocusable.
    expect(html).not.toMatch(/class="invisible">Sign In/i);
    expect(html).not.toContain('aria-hidden="true" tabindex="-1"');
  });

  it("shows the signed-out buttons while the session probe is still pending", () => {
    // The app origin never answers (paused deployment).
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>(() => {})));
    render(
      <AuthUserProvider>
        <Navbar />
      </AuthUserProvider>,
    );
    const slot = signedOutSlot();
    expect(slot).not.toHaveClass("invisible");
    expect(slot).not.toHaveAttribute("aria-hidden");
    const signIn = within(slot).getByRole("link", { name: /sign in/i });
    expect(signIn).toHaveAttribute("href", expect.stringContaining("/auth/login?returnTo=/dashboard"));
    expect(signIn).not.toHaveAttribute("tabindex");
    expect(within(slot).getByRole("link", { name: /sign up/i })).toBeInTheDocument();
  });

  it("keeps the signed-out buttons when the probe fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("Payment Required", { status: 402 })));
    render(
      <AuthUserProvider>
        <Navbar />
      </AuthUserProvider>,
    );
    // Let the failed probe settle.
    await new Promise((r) => setTimeout(r, 0));
    expect(signedOutSlot()).not.toHaveClass("invisible");
    expect(within(signedOutSlot()).getByRole("link", { name: /sign in/i })).toBeVisible();
  });

  it("swaps to the account menu in the same box once a session is found", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ sub: "auth0|1", name: "Asha" }), { status: 200 })),
    );
    render(
      <AuthUserProvider>
        <Navbar />
      </AuthUserProvider>,
    );
    expect(await screen.findByRole("button", { name: /account menu|asha/i })).toBeInTheDocument();
    // The signed-out pair stays as an invisible width reservation, hidden
    // from assistive tech and the tab order, so the swap moves nothing.
    const slot = signedOutSlot();
    expect(slot).toHaveClass("invisible");
    expect(slot).toHaveAttribute("aria-hidden", "true");
    for (const link of within(slot).getAllByRole("link", { hidden: true })) {
      expect(link).toHaveAttribute("tabindex", "-1");
    }
  });
});
