// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { IssueMarkerForm } from "@/components/dashboard/organizer/issue-marker-form";
import { ClaimPageClient } from "@/app/(auth)/claim/[token]/claim-client";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const events = [{ id: "event-1", title: "Mountain Hack" }];

function submit(answer: object, status = 200) {
  const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify(answer), { status }));
  vi.stubGlobal("fetch", fetchMock);
  const { container } = render(<IssueMarkerForm events={events} eventOptional={false} />);
  fireEvent.change(container.querySelector("[name=email]")!, { target: { value: "new@example.com" } });
  fireEvent.change(container.querySelector("[name=title]")!, { target: { value: "Winner" } });
  fireEvent.change(container.querySelector("[name=eventId]")!, { target: { value: "event-1" } });
  fireEvent.submit(container.querySelector("form")!);
  return fetchMock;
}

it("issues for the chosen event and shows the claim link when no email went out", async () => {
  const fetchMock = submit({ ok: true, ghost: true, emailed: false, claim_url: "https://example.com/claim/abc" });

  expect(await screen.findByText("https://example.com/claim/abc")).toBeTruthy();
  expect(screen.getByText(/our email did not go out/)).toBeTruthy();
  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toBe("/api/v1/issue-marker");
  expect(JSON.parse(init.body as string)).toMatchObject({ email: "new@example.com", title: "Winner", eventId: "event-1" });
});

it("shows the reason when the server refuses", async () => {
  submit({ error: "Forbidden: not your event" }, 403);
  expect(await screen.findByText("Forbidden: not your event")).toBeTruthy();
});

it("stops at the lengths the route accepts", () => {
  const { container } = render(<IssueMarkerForm events={events} eventOptional={false} />);
  expect(container.querySelector("[name=title]")!.getAttribute("maxlength")).toBe("200");
  expect(container.querySelector("textarea")!.getAttribute("maxlength")).toBe("2000");
});

it("offers no form to an organizer without events", () => {
  const { container } = render(<IssueMarkerForm events={[]} eventOptional={false} />);
  expect(container.querySelector("form")).toBeNull();
});

it("brings a signed-out member back to the claim page after signing in", () => {
  const { container } = render(
    <ClaimPageClient token="abc" markerTitle="Winner" markerDescription="" markerType="achievement" />,
  );
  const links = [...container.querySelectorAll("a")].map((a) => a.getAttribute("href"));
  expect(links.some((href) => href?.startsWith("/auth/login?returnTo=%2Fclaim%2Fabc"))).toBe(true);
});
