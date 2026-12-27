// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import path from "node:path";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AuthUserProvider } from "@/components/auth-user-provider";
import PWAInstallPrompt from "@/components/pwa-install-prompt";

let pathname = "/dashboard/hacker";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

/** Answers the sign-in question the header asks. */
let answer: (res: Response) => void;
const signedIn = () => act(async () => answer(Response.json({ sub: "auth0|1", name: "Asha" })));
const signedOut = () => act(async () => answer(new Response(null, { status: 401 })));

const mount = () => render(<AuthUserProvider><PWAInstallPrompt /></AuthUserProvider>);
const box = () => screen.queryByRole("region", { name: "Install Butwal Hacks" });

/** What Chrome does when the app can be installed. */
function browserOffers() {
  const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), { prompt: vi.fn(async () => {}) });
  act(() => void window.dispatchEvent(event));
  return event;
}

beforeEach(() => {
  pathname = "/dashboard/hacker";
  localStorage.clear();
  vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>((resolve) => { answer = resolve; })));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("shows when the browser offers the install before the sign-in answer is there", async () => {
  mount();
  const event = browserOffers();
  expect(event.defaultPrevented).toBe(true);
  expect(box()).toBeNull();
  await signedIn();
  expect(box()).not.toBeNull();
});

it("shows when the browser offers the install later", async () => {
  mount();
  await signedIn();
  expect(box()).toBeNull();
  browserOffers();
  expect(box()).not.toBeNull();
});

it("stays away from signed-out visitors and from pages outside the dashboard", async () => {
  mount();
  browserOffers();
  await signedOut();
  expect(box()).toBeNull();
  cleanup();

  pathname = "/events/cyberutsav-lumbini";
  mount();
  browserOffers();
  await signedIn();
  expect(box()).toBeNull();
});

it.each(["Dismiss", "Install"])("does not come back after %s", async (button) => {
  mount();
  const event = browserOffers();
  await signedIn();
  fireEvent.click(screen.getByRole("button", { name: button }));
  expect(event.prompt).toHaveBeenCalledTimes(button === "Install" ? 1 : 0);
  expect(box()).toBeNull();
  browserOffers(); // Chrome may offer again on the same page
  expect(box()).toBeNull();
  cleanup();

  mount(); // the next page load
  browserOffers();
  await signedIn();
  expect(box()).toBeNull();
});

it("does not ask when the browser cannot remember the answer", async () => {
  vi.stubGlobal("localStorage", { getItem: () => { throw new Error("blocked"); } });
  mount();
  browserOffers();
  await signedIn();
  expect(box()).toBeNull();
});

it("sits inside the sign-in provider in the root layout", () => {
  // Outside it the box never appeared for anyone: nobody ever counted as signed in.
  const layout = readFileSync(path.join(__dirname, "../../app/layout.tsx"), "utf8");
  expect(layout.split("<AuthUserProvider>")[1].split("</AuthUserProvider>")[0]).toContain("<PWAInstallPrompt />");
});
