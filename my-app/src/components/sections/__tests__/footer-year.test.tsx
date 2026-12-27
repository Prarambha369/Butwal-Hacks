// @vitest-environment happy-dom
import { act } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";

import Footer from "@/components/sections/Footer";

afterEach(() => vi.useRealTimers());

it("does not break a page that was built last year", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-31T12:00:00Z"));
  const box = document.createElement("div");
  box.innerHTML = renderToString(<Footer />);
  expect(box.textContent).toContain("2026");

  vi.setSystemTime(new Date("2027-01-01T12:00:00Z"));
  const onRecoverableError = vi.fn();
  const root = await act(async () => hydrateRoot(box, <Footer />, { onRecoverableError }));
  expect(onRecoverableError).not.toHaveBeenCalled();
  await act(async () => root.unmount());
});
