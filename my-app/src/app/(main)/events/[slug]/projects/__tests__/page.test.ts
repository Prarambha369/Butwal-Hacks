import { describe, expect, it, vi } from "vitest";

vi.mock("@/utils/supabase", () => ({ createServiceClient: vi.fn() }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

import { createServiceClient } from "@/utils/supabase";
import { events } from "@/lib/content";
import EventExpoPage from "../page";

function open(slug: string, event: object | null) {
  const db: Record<string, unknown> = {
    then: (done: (v: unknown) => void) => done({ data: [], error: null }),
    single: async () => ({ data: event, error: null }),
  };
  for (const m of ["from", "select", "eq", "order", "in", "limit"]) db[m] = () => db;
  vi.mocked(createServiceClient).mockReturnValue(db as never);
  return EventExpoPage({ params: Promise.resolve({ slug }) });
}

const row = { id: "e1", title: "Hack", slug: "hack", organizer_id: null };

describe("/events/[slug]/projects", () => {
  it("does not open for an unpublished event, even one the site also describes in code", async () => {
    await expect(open("hack", { ...row, is_published: false })).rejects.toThrow("NOT_FOUND");
    await expect(open(events[0].slug, { ...row, is_published: false })).rejects.toThrow("NOT_FOUND");
  });

  it("opens for a published event", async () => {
    await expect(open("hack", { ...row, is_published: true })).resolves.toBeTruthy();
  });

  it("does not open when there is no such event", async () => {
    await expect(open("nothing-here", null)).rejects.toThrow("NOT_FOUND");
  });
});
