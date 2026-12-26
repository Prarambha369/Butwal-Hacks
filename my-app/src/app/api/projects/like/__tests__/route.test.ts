import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/auth0", () => ({ auth0: { getSession: vi.fn() } }));
vi.mock("@/utils/supabase", () => ({ createServiceClient: vi.fn() }));
vi.mock("@/lib/actions/projects", () => ({ toggleProjectLike: vi.fn() }));

import { auth0 } from "@/lib/auth0";
import { createServiceClient } from "@/utils/supabase";
import { GET } from "../route";

const getSession = auth0.getSession as ReturnType<typeof vi.fn>;
const req = (id = "11111111-1111-4111-8111-111111111111") =>
  new NextRequest(`https://app.example/api/projects/like?project_id=${id}`);

function db(...results: unknown[]) {
  const q: Record<string, unknown> = {
    maybeSingle: () => Promise.resolve({ data: results.shift() ?? null }),
  };
  for (const m of ["from", "select", "eq"]) q[m] = () => q;
  vi.mocked(createServiceClient).mockReturnValue(q as never);
}

beforeEach(() => getSession.mockResolvedValue({ user: { sub: "auth0|1" } }));

describe("GET /api/projects/like", () => {
  it("is 401 when signed out", async () => {
    getSession.mockResolvedValue(null);
    expect((await GET(req())).status).toBe(401);
  });

  it("is 400 for a bad id", async () => {
    expect((await GET(req("nope"))).status).toBe(400);
  });

  it("answers for the signed-in member only", async () => {
    db({ id: "p1" }, { id: "like" });
    expect(await (await GET(req())).json()).toEqual({ liked: true });
    db({ id: "p1" }, null);
    expect(await (await GET(req())).json()).toEqual({ liked: false });
  });
});
