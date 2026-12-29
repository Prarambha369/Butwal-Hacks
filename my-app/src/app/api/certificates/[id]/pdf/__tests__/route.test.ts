import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The public certificate PDF route.
 *
 * The properties that matter are negative: a revoked certificate must not
 * print, an id that is not a UUID must not reach the database, and a response
 * must never be cacheable, because a cached PDF outlives its own revocation.
 */

// Hoisted: vi.mock factories run before the imports they substitute.
const h = vi.hoisted(() => ({
  mockResolve: vi.fn(),
  mockTemplate: vi.fn(),
  mockRender: vi.fn(),
  mockHackdayRender: vi.fn(),
  rpc: vi.fn(),
  session: vi.fn(),
  rows: {} as Record<string, unknown>,
  logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock("@/utils/supabase", () => ({
  createServiceClient: () => ({
    rpc: h.rpc,
    from: (table: string) => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: h.rows[table] ?? null }) }) }) }),
  }),
}));
vi.mock("@/lib/verify/resolve", () => ({
  resolveVerifiable: h.mockResolve,
  isCertificateActive: (s?: string | null) => s !== "revoked" && s !== "void",
  isClaimed: (p?: { is_claimed?: boolean | null } | null) => p?.is_claimed === true,
}));
vi.mock("@/lib/auth0", () => ({ auth0: { getSession: h.session } }));
// The route imports the resolver from @/lib/certificates/templates. This test
// used to mock @/lib/actions/certificates, so the mock never applied and the
// REAL resolver ran -- and since the fixture event id "evt-1" is not a UUID it
// always returned null. The "still prints when no template exists" case
// therefore passed for the wrong reason, and nothing exercised the
// resolved-template path at all.
vi.mock("@/lib/certificates/templates", () => ({ resolveTemplateForEvent: h.mockTemplate }));
vi.mock("@/lib/certificates/render", () => ({ renderCertificate: h.mockRender }));
vi.mock("@/lib/certificates/hackday-2026", () => ({
  renderHackday2026Certificate: h.mockHackdayRender,
}));
vi.mock("@/lib/certificates/template", () => ({
  normaliseTemplate: (r: Record<string, unknown>) => ({ ...r, fields: [], name: "Built-in" }),
}));
vi.mock("@/lib/logger", () => ({ logger: h.logger }));

import { GET } from "@/app/api/certificates/[id]/pdf/route";

const ID = "11111111-2222-3333-4444-555555555555";
const req = new Request("https://www.butwalhacks.com/api/certificates/x/pdf");
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

const cert = (over: Record<string, unknown> = {}) => ({
  kind: "certificate" as const,
  certificate: {
    id: ID,
    issue_date: "2026-01-08",
    status: "issued",
    created_at: "2026-01-08",
    profile: { id: "p1", full_name: "Asha Sharma", bh_id: "bh-0123", email: "a@x.com", is_claimed: true },
    events: { id: "evt-1", title: "Build In Public 2026" },
    ...over,
  },
});

beforeEach(() => {
  vi.clearAllMocks();
  h.mockTemplate.mockResolvedValue({ id: "tpl-1", fields: [], pageWidth: 1056, pageHeight: 816, backgroundUrl: null });
  h.mockRender.mockResolvedValue({ bytes: new Uint8Array([37, 80, 68, 70, 45, 49, 46, 55]), warnings: [] });
  h.mockHackdayRender.mockResolvedValue({ bytes: new Uint8Array([37, 80, 68, 70, 45, 49, 46, 55]), warnings: [] });
  h.rpc.mockResolvedValue({ data: null, error: null });
  h.session.mockResolvedValue(null);
  h.rows = {};
});

describe("certificate PDF route", () => {
  it("returns a PDF", async () => {
    h.mockResolve.mockResolvedValue(cert());
    const res = await GET(req, ctx(ID));
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("application/pdf");
    const buf = new Uint8Array(await res.arrayBuffer());
    expect(String.fromCharCode(...buf.slice(0, 5))).toBe("%PDF-");
  });

  it("never lets a certificate be cached", async () => {
    // A CDN-cached copy would still be printable after a revocation.
    h.mockResolve.mockResolvedValue(cert());
    const res = await GET(req, ctx(ID));
    expect(res.headers.get("Cache-Control")).toMatch(/no-store/);
  });

  it("sets a safe filename from the recipient name", async () => {
    h.mockResolve.mockResolvedValue(cert());
    const res = await GET(req, ctx(ID));
    expect(res.headers.get("Content-Disposition")).toMatch(/butwal-hacks-Asha-Sharma\.pdf/);
  });

  it("strips path traversal and separators out of the filename", async () => {
    h.mockResolve.mockResolvedValue(cert({ profile: { id: "p1", full_name: "../../etc/passwd", bh_id: null, email: null, is_claimed: true } }));
    const res = await GET(req, ctx(ID));
    const cd = res.headers.get("Content-Disposition") ?? "";
    expect(cd).not.toContain("/");
    expect(cd).not.toContain("..");
  });

  it("refuses to print a revoked certificate", async () => {
    h.mockResolve.mockResolvedValue(cert({ status: "revoked" }));
    const res = await GET(req, ctx(ID));
    expect(res.status).toBe(410);
    expect(h.mockRender).not.toHaveBeenCalled();
  });

  it("refuses to print a voided certificate", async () => {
    h.mockResolve.mockResolvedValue(cert({ status: "void" }));
    expect((await GET(req, ctx(ID))).status).toBe(410);
  });

  it("rejects a malformed id without touching the database", async () => {
    const res = await GET(req, ctx("../../etc/passwd"));
    expect(res.status).toBe(400);
    expect(h.mockResolve).not.toHaveBeenCalled();
  });

  it("404s an unknown id", async () => {
    h.mockResolve.mockResolvedValue(null);
    expect((await GET(req, ctx(ID))).status).toBe(404);
  });

  it("redirects a marker id to its verification page", async () => {
    h.mockResolve.mockResolvedValue({ kind: "marker", marker: { id: ID } });
    const res = await GET(req, ctx(ID));
    expect(res.status).toBe(307);
    expect(res.headers.get("Location")).toBe(`/verify/${ID}`);
  });

  it("still prints when no template has been designed yet", async () => {
    // A missing template is a supported state, not an outage. Now genuinely
    // exercised, since the mock above actually applies.
    h.mockTemplate.mockResolvedValue(null);
    h.mockResolve.mockResolvedValue(cert());
    const res = await GET(req, ctx(ID));
    expect(res.status).toBe(200);
    expect(h.mockTemplate).toHaveBeenCalledWith("evt-1");
  });

  it("passes the resolved template through to the renderer", async () => {
    const tpl = { id: "tpl-1", name: "Summit", fields: [], pageWidth: 794, pageHeight: 1123 };
    h.mockTemplate.mockResolvedValue(tpl);
    h.mockResolve.mockResolvedValue(cert());
    await GET(req, ctx(ID));
    expect(h.mockRender).toHaveBeenCalledWith(expect.objectContaining({ template: tpl }));
  });

  it("logs render warnings instead of swallowing them", async () => {
    h.mockRender.mockResolvedValue({ bytes: new Uint8Array([37, 80, 68, 70]), warnings: ["Devanagari cannot render"] });
    h.mockResolve.mockResolvedValue(cert());
    await GET(req, ctx(ID));
    expect(h.logger.warn).toHaveBeenCalledWith("certificate.pdf.warnings", expect.objectContaining({ warnings: expect.arrayContaining(["Devanagari cannot render"]) }));
  });

  it("500s rather than serving a half-built file if rendering throws", async () => {
    h.mockRender.mockRejectedValue(new Error("pdf-lib exploded"));
    h.mockResolve.mockResolvedValue(cert());
    const res = await GET(req, ctx(ID));
    expect(res.status).toBe(500);
    expect(res.headers.get("Content-Type")).toBe("application/json");
  });

  it("counts the download", async () => {
    h.mockResolve.mockResolvedValue(cert());
    await GET(req, ctx(ID));
    expect(h.rpc).toHaveBeenCalledWith("record_certificate_download", {
      p_certificate_id: ID,
      p_event_id: "evt-1",
    });
  });

  it("rejects a certificate with no linked event, rather than rendering a blank", async () => {
    h.mockResolve.mockResolvedValue(cert({ events: null }));
    const res = await GET(req, ctx(ID));
    expect(res.status).toBe(422);
    expect(h.mockRender).not.toHaveBeenCalled();
  });

  it("pins the issue date to Nepal time, not the server's zone", async () => {
    // issue_date is TIMESTAMPTZ and toLocaleDateString without a timeZone
    // follows the host: Vercel is UTC, a Kathmandu laptop is +05:45. An
    // evening-UTC issue date printed a different day in each. The fixture is
    // late-evening UTC specifically so a UTC render and a Kathmandu render
    // disagree.
    h.mockResolve.mockResolvedValue(cert({ issue_date: "2026-10-01T18:30:00Z" }));
    await GET(req, ctx(ID));
    const values = h.mockRender.mock.calls[0]?.[0]?.values;
    expect(values.date).toBe("October 2, 2026");
  });

  it("does not fail the download when the counter errors", async () => {
    // A missing count is an audit-trail problem; failing the request would hand
    // the recipient a broken certificate for it. But it used to be discarded
    // silently, so the counter could stay frozen at 0 forever.
    h.rpc.mockResolvedValue({ data: null, error: { message: "permission denied" } });
    h.mockResolve.mockResolvedValue(cert());
    const res = await GET(req, ctx(ID));
    expect(res.status).toBe(200);
    expect(h.logger.warn).toHaveBeenCalledWith(
      "certificate.pdf.download_count_failed",
      expect.objectContaining({ error: "permission denied" }),
    );
  });

  it("passes the recipient name and a verification URL to the renderer", async () => {
    h.mockResolve.mockResolvedValue(cert());
    await GET(req, ctx(ID));
    expect(h.mockRender).toHaveBeenCalledWith(
      expect.objectContaining({
        values: expect.objectContaining({ name: "Asha Sharma", bh_id: "bh-0123" }),
        verifyUrl: `https://www.butwalhacks.com/verify/${ID}`,
      }),
    );
  });

  it("uses the hackday-2026 renderer and accepts certificate numbers in any case", async () => {
    h.mockResolve.mockResolvedValue(
      cert({
        certificate_number: "BH-HD26-7K4QXM",
        award: "1st Prize",
        team_name: "Team Aurora",
        design: "hackday-2026",
        issue_date: "2026-01-17T06:00:00Z",
      }),
    );
    const res = await GET(req, ctx("bh-hd26-7k4qxm"));
    expect(res.status).toBe(200);
    expect(h.mockResolve).toHaveBeenCalledWith(expect.anything(), "BH-HD26-7K4QXM");
    expect(h.mockRender).not.toHaveBeenCalled();
    expect(h.mockHackdayRender).toHaveBeenCalledWith({
      fullName: "Asha Sharma",
      teamName: "Team Aurora",
      award: "1st Prize",
      certificateNumber: "BH-HD26-7K4QXM",
      issueDate: "2026-01-17T06:00:00Z",
      verifyUrl: "https://www.butwalhacks.com/verify/BH-HD26-7K4QXM",
    });
    expect(h.rpc).toHaveBeenCalledWith("record_certificate_download", {
      p_certificate_id: ID,
      p_event_id: "evt-1",
    });
  });

  it("keeps revoked hackday-2026 certificates non-printable by certificate number", async () => {
    h.mockResolve.mockResolvedValue(
      cert({
        status: "revoked",
        certificate_number: "BH-HD26-7K4QXM",
        design: "hackday-2026",
      }),
    );
    const res = await GET(req, ctx("BH-HD26-7K4QXM"));
    expect(res.status).toBe(410);
    expect(h.mockHackdayRender).not.toHaveBeenCalled();
  });
});

describe("an unclaimed certificate", () => {
  const unclaimed = () =>
    cert({ design: "hackday-2026", certificate_number: "BH-HD26-7K4QXM", profile: { id: "p1", full_name: "Asha Sharma", is_claimed: false } });

  it.each([ID, "BH-HD26-7K4QXM"])("is not printed for the public, asked for as %s", async (id) => {
    h.mockResolve.mockResolvedValue(unclaimed());
    const res = await GET(req, ctx(id));
    expect(res.status).toBe(403);
    expect(await res.text()).not.toContain("Asha");
    expect(h.mockHackdayRender).not.toHaveBeenCalled();
  });

  it.each([
    ["its organizer", "organizer", "u1", 200],
    ["another organizer", "organizer", "u2", 403],
    ["another member", "hacker", "u1", 403],
  ])("answers %s", async (_who, role, organizerId, status) => {
    h.session.mockResolvedValue({ user: { sub: "auth0|1", email: "o@x.com", email_verified: true } });
    h.rows = { profiles: { id: "u1", role }, events: { organizer_id: organizerId } };
    h.mockResolve.mockResolvedValue(unclaimed());
    expect((await GET(req, ctx(ID))).status).toBe(status);
  });

  it("is printed for a verified maintainer", async () => {
    h.session.mockResolvedValue({ user: { sub: "auth0|1", email: "m@butwalhacks.com", email_verified: true } });
    h.rows = { profiles: { id: "u9", role: "maintainer" }, events: { organizer_id: "u2" } };
    h.mockResolve.mockResolvedValue(unclaimed());
    expect((await GET(req, ctx(ID))).status).toBe(200);
  });
});
