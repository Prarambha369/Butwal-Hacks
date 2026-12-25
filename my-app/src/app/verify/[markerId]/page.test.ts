import { expect, it, vi } from "vitest";

vi.mock("@/utils/supabase", () => ({ createServiceClient: vi.fn() }));

// A cached page keeps saying "active" to the next visitor after a certificate is revoked.
it("is never served from a cache", async () => {
  const page = await import("./page");
  expect(page.dynamic).toBe("force-dynamic");
  expect(page).not.toHaveProperty("revalidate");
});
