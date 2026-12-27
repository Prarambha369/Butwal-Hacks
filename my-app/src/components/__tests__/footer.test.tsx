// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

async function blogLink() {
  vi.resetModules(); // the footer reads the setting once, when it loads
  const { default: Footer } = await import("@/components/sections/Footer");
  render(<Footer />);
  expect(screen.getByRole("link", { name: "Learn" })).toBeTruthy();
  return screen.queryByRole("link", { name: "Blog" });
}

describe("the footer's Blog link", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
  });

  it("is there normally", async () => {
    vi.stubEnv("NEXT_PUBLIC_BLOG_EMPTY", "");
    expect((await blogLink())?.getAttribute("href")).toBe("/blog");
  });

  it("is left out while no post is published", async () => {
    vi.stubEnv("NEXT_PUBLIC_BLOG_EMPTY", "1");
    expect(await blogLink()).toBeNull();
  });
});
