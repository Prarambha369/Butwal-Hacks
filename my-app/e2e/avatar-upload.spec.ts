import { test, expect } from "./fixtures";

// ─── Unauthenticated ───────────────────────────────────────────────
test.describe("Avatar Upload — Unauthenticated", () => {
  test("redirects to /auth/login when accessing profile page", async ({ request }) => {
    // Uses APIRequestContext with maxRedirects: 0 so we can inspect the
    // actual redirect response rather than following it — matching the
    // pattern established in rbac-routing.spec.ts.
    const response = await request.get("/dashboard/profile", { maxRedirects: 0 });

    // The proxy middleware should redirect to /auth/login
    expect(response.status()).toBe(307);
    const location = response.headers()["location"] || "";
    expect(location).toContain("/auth/login");
  });
});
