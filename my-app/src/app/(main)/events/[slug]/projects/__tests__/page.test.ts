import { describe, expect, it, vi } from "vitest";

vi.mock("@/utils/supabase", () => ({ createServiceClient: vi.fn() }));
vi.mock("@/lib/static-params", () => ({ eventSlugParams: vi.fn(async () => [{ slug: "from-the-database" }]) }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

import { createServiceClient } from "@/utils/supabase";
import { events } from "@/lib/content";
import EventExpoPage, { generateMetadata, generateStaticParams } from "../page";

function mockEvent(event: object | null) {
  const db: Record<string, unknown> = {
    then: (done: (v: unknown) => void) => done({ data: [], error: null }),
    single: async () => ({ data: event, error: null }),
    maybeSingle: async () => ({ data: event, error: null }),
  };
  for (const m of ["from", "select", "eq", "order", "in", "limit"]) db[m] = () => db;
  vi.mocked(createServiceClient).mockReturnValue(db as never);
}

function open(slug: string, event: object | null) {
  mockEvent(event);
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

  it("is built for the same events as the event page, under the event's own name", async () => {
    expect(await generateStaticParams()).toEqual([{ slug: "from-the-database" }]);
    mockEvent({ title: "Hack in Lumbini" });
    const { title } = await generateMetadata({ params: Promise.resolve({ slug: "from-the-database" }) });
    expect(JSON.stringify(title)).toContain("Hack in Lumbini");
  });

  it("does not open when there is no such event", async () => {
    await expect(open("nothing-here", null)).rejects.toThrow("NOT_FOUND");
  });
});
