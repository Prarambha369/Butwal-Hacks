import { afterEach, describe, expect, it, vi } from "vitest";
import { getUserIdentities } from "@/lib/auth0-management";
import { readLinkedAccounts } from "@/lib/auth0-providers";

vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn() } }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("identity ids", () => {
  it("come back from the Management API as text, even when it sends a number", async () => {
    vi.stubEnv("AUTH0_DOMAIN", "auth.example.test");
    vi.stubEnv("AUTH0_M2M_CLIENT_ID", "id");
    vi.stubEnv("AUTH0_M2M_CLIENT_SECRET", "secret");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        Response.json(
          url.endsWith("/oauth/token")
            ? { access_token: "t", expires_in: 86400 }
            : { identities: [{ provider: "github", connection: "github", user_id: 42, isSocial: true }] },
        ),
      ),
    );
    expect((await getUserIdentities("auth0|primary")).map((i) => i.user_id)).toEqual(["42"]);
  });

  it("are read safely from whatever the saved column holds", () => {
    expect(readLinkedAccounts({})).toEqual([]);
    expect(readLinkedAccounts(null)).toEqual([]);
    expect(readLinkedAccounts([null, "github", { user_id: "1" }, { provider: "github", user_id: 7 }, { provider: "linkedin" }])).toEqual([
      { provider: "github", user_id: "7" },
      { provider: "linkedin", user_id: "" },
    ]);
  });
});
