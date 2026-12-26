// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("posthog-js", () => ({ default: { capture: vi.fn() } }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("@/lib/actions/projects", () => ({ submitProject: vi.fn() }));
vi.mock("@/lib/actions/my-reads", () => ({ getMyProfile: vi.fn(), getMyRegisteredEvents: vi.fn() }));
vi.mock("@/components/auth-user-provider", () => ({ useAuthUser: () => ({ user: null }) }));
vi.mock("@/components/cloudinary-upload", () => ({ CloudinaryUpload: () => null }));

import ProjectSubmissionForm from "../project-submission-form";

const fetchMock = vi.fn();
beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock.mockReset().mockResolvedValue(Response.json({ pitch: "A pitch.", model: "m" })));
  render(<ProjectSubmissionForm />);
  fireEvent.input(screen.getByPlaceholderText(/AgriTech/), { target: { value: "Butwal Hacks Site" } });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const description = () => screen.getByLabelText<HTMLTextAreaElement>("Description");
const generate = () => fireEvent.click(screen.getByRole("button", { name: "Generate with AI" }));

it("asks for a line or two instead of inventing a project from the title", async () => {
  generate();
  expect((await screen.findByRole("alert")).textContent).toMatch(/write a line or two/i);
  expect(document.activeElement).toBe(description());
  expect(fetchMock).not.toHaveBeenCalled();

  fireEvent.input(description(), { target: { value: "It lists hackathons near you." } });
  await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
});

it("sends the person's own words and fills in the pitch", async () => {
  fireEvent.input(description(), { target: { value: " It lists hackathons near you. " } });
  generate();
  await waitFor(() => expect(description().value).toBe("A pitch."));
  expect(JSON.parse(fetchMock.mock.calls[0][1].body).description).toBe("It lists hackathons near you.");
});
