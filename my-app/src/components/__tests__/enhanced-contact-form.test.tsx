// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("topic=press"),
}));

import { EnhancedContactForm, contactEndpoint } from "@/components/enhanced-contact-form";

function fill() {
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Sita Sharma" } });
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "sita@example.com" } });
  fireEvent.change(screen.getByLabelText("Subject"), { target: { value: "Interview request" } });
  fireEvent.change(screen.getByLabelText("Message"), { target: { value: "Could we talk about the event?" } });
}

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_CONTACT_ENDPOINT", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://placeholder.supabase.co");
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("EnhancedContactForm", () => {
  it("posts to the Supabase contact function", () => {
    expect(contactEndpoint()).toBe("https://placeholder.supabase.co/functions/v1/contact");
  });

  it("sends the form and shows success only after the server confirms", async () => {
    fetchMock.mockResolvedValue(new Response('{"ok":true}', { status: 200 }));
    render(<EnhancedContactForm />);
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Send Message" }));

    await screen.findByText(/your message is on its way/i);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://placeholder.supabase.co/functions/v1/contact");
    expect(JSON.parse(init.body)).toEqual({
      topic: "press",
      name: "Sita Sharma",
      email: "sita@example.com",
      subject: "Interview request",
      message: "Could we talk about the event?",
      website: "",
    });
  });

  it("uses NEXT_PUBLIC_CONTACT_ENDPOINT when set", () => {
    vi.stubEnv("NEXT_PUBLIC_CONTACT_ENDPOINT", "http://127.0.0.1:54321/functions/v1/contact");
    expect(contactEndpoint()).toBe("http://127.0.0.1:54321/functions/v1/contact");
  });

  it("locks the fields while sending", async () => {
    let resolve: (r: Response) => void = () => {};
    fetchMock.mockReturnValue(new Promise<Response>((r) => { resolve = r; }));
    render(<EnhancedContactForm />);
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Send Message" }));
    await screen.findByRole("button", { name: "Sending…" });
    expect(screen.getByLabelText("Message").closest("fieldset")?.disabled).toBe(true);
    resolve(new Response('{"error":"nope"}', { status: 500 }));
    await screen.findByText("nope");
    expect(screen.getByLabelText("Message").closest("fieldset")?.disabled).toBe(false);
  });

  it("shows the server error and keeps the typed text on failure", async () => {
    fetchMock.mockResolvedValue(new Response('{"error":"Too many messages."}', { status: 429 }));
    render(<EnhancedContactForm />);
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Send Message" }));

    await screen.findByText("Too many messages.");
    expect(screen.queryByText(/on its way/i)).toBeNull();
    expect((screen.getByLabelText("Message") as HTMLTextAreaElement).value).toBe("Could we talk about the event?");
    expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe("Sita Sharma");
  });

  it("shows a fallback error when the network fails", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    render(<EnhancedContactForm />);
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Send Message" }));

    await waitFor(() => expect(screen.getByRole("status").textContent).toMatch(/couldn't send/i));
    expect((screen.getByLabelText("Subject") as HTMLInputElement).value).toBe("Interview request");
  });
});
