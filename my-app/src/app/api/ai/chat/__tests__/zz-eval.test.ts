import { it, vi } from "vitest";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { NextRequest } from "next/server";

vi.mock("@/lib/rate-limiter", () => ({ withRateLimit: (fn: unknown) => fn }));
vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() } }));
vi.mock("@/lib/ai/upcoming-events", () => ({
  getUpcomingEventsContext: async () =>
    "Upcoming published events:\n- CyberUtsav Lumbini (2027-01-15T03:15:00+00:00 to 2027-01-17T12:15:00+00:00) at Lumbini World School, Tillottama-13, Madhawaliya, Butwal — https://butwalhacks.com/events/cyberutsav-lumbini",
}));
vi.mock("@/lib/ai/embeddings", async () => {
  const { embedText } = await import("@/lib/ai/gemini-embeddings");
  const { sanitizeContextChunk } = await import("@/lib/ai/chat-guardrails");
  const rows = readFileSync(process.env.ROWS!, "utf8").trim().split("\n").map((l) => JSON.parse(l))
    .map((r) => ({ content: r.content as string, metadata: r.metadata, v: JSON.parse(r.embedding) as number[] }));
  const cos = (a: number[], b: number[]) => {
    let d = 0, x = 0, y = 0;
    a.forEach((n, i) => { d += n * b[i]; x += n * n; y += b[i] * b[i]; });
    return d / Math.sqrt(x * y);
  };
  return {
    isRagEnabled: () => true,
    searchContent: async (q: string, o: { limit: number; threshold: number }) => {
      const e = await embedText(q);
      return rows.map((r) => ({ ...r, content: sanitizeContextChunk(r.content), similarity: cos(e, r.v) }))
        .filter((r) => r.similarity > o.threshold).sort((a, b) => b.similarity - a.similarity).slice(0, o.limit);
    },
  };
});

let last: { remaining?: string | null; usage?: unknown } = {};
const real = globalThis.fetch;
globalThis.fetch = (async (url: string, init?: RequestInit) => {
  const res = await real(url, init);
  if (String(url).includes("groq.com")) {
    last.remaining = res.headers.get("x-ratelimit-remaining-requests");
    if (res.ok) last.usage = (await res.clone().json()).usage;
  }
  return res;
}) as typeof fetch;

it("eval", { timeout: 7_000_000 }, async () => {
  const { POST } = await import("../route");
  const convos = JSON.parse(readFileSync(process.env.QS!, "utf8")) as { type: string; turns: string[] }[];
  const out = process.env.OUT!;
  const done: Record<string, unknown>[] = existsSync(out) ? JSON.parse(readFileSync(out, "utf8")) : [];
  let n = 0;
  for (const c of convos) {
    const history: { role: string; content: string }[] = [];
    for (const q of c.turns) {
      let row = done[n];
      if (!row) {
        let status = 0, reply = "";
        last = {};
        for (let attempt = 0; attempt < 4; attempt++) {
          const res = await POST(new NextRequest("https://x.test/api/ai/chat", { method: "POST", body: JSON.stringify({ message: q, history }) }));
          const json = await res.json();
          status = res.status; reply = json.reply ?? json.error;
          if (status === 200 || last.remaining === "0") break;
          await new Promise((r) => setTimeout(r, 40_000));
        }
        if (status !== 200) throw new Error(`stopped at ${n}: ${status} remaining=${last.remaining}`);
        row = { type: c.type, q, prior: history.filter((m) => m.role === "user").map((m) => m.content), reply, ...last };
        done.push(row);
        writeFileSync(out, JSON.stringify(done, null, 1));
        if (last.usage) await new Promise((r) => setTimeout(r, 27_000));
      }
      history.push({ role: "user", content: q }, { role: "assistant", content: row.reply as string });
      n++;
    }
  }
});
