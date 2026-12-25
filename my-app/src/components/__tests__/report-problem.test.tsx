// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ReportProblemForm } from "@/components/report-problem";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function submit(status: number, body: object) {
  const fetch = vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fetch);
  render(<ReportProblemForm />);
  fireEvent.change(screen.getByLabelText("What went wrong?"), { target: { value: "Broken button" } });
  fireEvent.click(screen.getByRole("button", { name: "Send report" }));
  return fetch;
}

describe("ReportProblemForm", () => {
  it("says sent only when the function accepted it, without query or hash", async () => {
    window.history.replaceState(null, "", "/events?token=abc#x");
    const fetch = submit(200, { ok: true });
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("Sent"));
    const sent = JSON.parse(String(fetch.mock.calls[0][1].body)) as { page: string };
    expect(sent.page).toBe(`${window.location.origin}/events`);
  });

  it("shows the failure and keeps what was typed", async () => {
    submit(502, { error: "We couldn't send your report." });
    expect((await screen.findByRole("alert")).textContent).toContain("couldn't send");
    expect((screen.getByLabelText("What went wrong?") as HTMLTextAreaElement).value).toBe("Broken button");
  });
});
