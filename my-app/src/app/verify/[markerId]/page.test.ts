import { expect, it, vi } from "vitest";
import { resolveVerifiable } from "@/lib/verify/resolve";

vi.mock("@/utils/supabase", () => ({ createServiceClient: vi.fn() }));
vi.mock("@/lib/verify/resolve", async (original) => ({
  ...(await original<typeof import("@/lib/verify/resolve")>()),
  resolveVerifiable: vi.fn(),
}));

// A cached page keeps saying "active" to the next visitor after a certificate is revoked.
it("is never served from a cache", async () => {
  const page = await import("./page");
  expect(page.dynamic).toBe("force-dynamic");
  expect(page).not.toHaveProperty("revalidate");
});

it.each([true, false])("title and link preview name the prize only when claimed (%s)", async (is_claimed) => {
  vi.mocked(resolveVerifiable).mockResolvedValue({
    kind: "certificate",
    certificate: {
      id: "c1", issue_date: "2026-12-26", created_at: "2026-12-26", status: "issued", award: "1st Prize",
      profile: { id: "p1", full_name: "Asha Thapa", is_claimed }, events: { id: "e1", title: "HackDay Butwal" },
    },
  });
  const { generateMetadata } = await import("./page");
  const metadata = JSON.stringify(await generateMetadata({ params: Promise.resolve({ markerId: `c-${is_claimed}` }) }));
  expect(metadata).not.toContain("Asha");
  expect(/Achievement/.test(metadata)).toBe(is_claimed);
  expect(metadata.includes("not claimed")).toBe(!is_claimed);
});
