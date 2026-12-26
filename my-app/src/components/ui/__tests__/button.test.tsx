import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Button } from "@/components/ui/button";

describe("Button asChild", () => {
  it("styles the link itself, not a second link inside it", () => {
    const html = renderToStaticMarkup(
      <Button asChild>
        <a href="/x">Re-run checks</a>
      </Button>,
    );
    expect(html.match(/<a /g)).toHaveLength(1);
    expect(html).toMatch(/<a [^>]*href="\/x"[^>]*class="[^"]*inline-flex/);
    expect(html).toContain(">Re-run checks</a>");
  });
});
