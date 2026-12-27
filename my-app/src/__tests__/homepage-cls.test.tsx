// @vitest-environment happy-dom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import LiveStatsCounter from "@/components/home/live-stats-counter";

/**
 * Regression guard for the site's dominant Cumulative Layout Shift.
 *
 * Lighthouse attributed the shift to `div.bh-bg-grid`, but that overlay is
 * `absolute inset-0` — it only moved because content above it resized after
 * hydration. The stats skeleton omitted the footnote paragraph entirely, so
 * the section grew ~55px once the real numbers replaced it.
 *
 * The fix makes the layout structurally invariant rather than pixel-tuned, so
 * these assertions check structure: a footnote that is present in both states.
 */
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("stats layout stability (CLS)", () => {
  it("reserves the stats footnote line box while the skeleton is showing", () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    const { container } = render(<LiveStatsCounter />);

    expect(container.querySelectorAll("p.mt-10")).toHaveLength(1);
  });

  it("does not mount or unmount the footnote between skeleton and loaded states", async () => {
    const footnotes = () => document.querySelectorAll("p.mt-10").length;

    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    render(<LiveStatsCounter />);
    expect(footnotes()).toBe(1);

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          total_hackers: 128,
          total_events: 34,
          total_projects: 7,
          total_trust_markers: 5,
        }),
      }),
    );

    for (let i = 0; i < 10; i++) {
      await act(async () => {
        await Promise.resolve();
      });
    }

    expect(footnotes()).toBe(1);
  });

  it("mirrors the loaded stat's line boxes in the skeleton", () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    const { container } = render(<LiveStatsCounter />);

    // Each skeleton card must reuse the loaded markup's line boxes
    // (text-5xl/6xl number, 3px rule, text-sm label) so the swap is a pure
    // paint change with no reflow.
    const cards = container.querySelectorAll(".grid > div");
    expect(cards).toHaveLength(4);
    for (const card of Array.from(cards)) {
      expect(card.querySelectorAll("p")).toHaveLength(2);
      expect(card.querySelector(".h-\\[3px\\]")).not.toBeNull();
    }
  });
});
