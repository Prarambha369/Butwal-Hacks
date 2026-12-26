import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/logger", () => ({ logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() } }));

import { logger } from "@/lib/logger";
import { callGroq, GROQ_VISION_MODEL } from "../groq-client";

const fetchMock = vi.fn();
const answer = (content: string | null, finish_reason = "stop") =>
  Response.json({
    model: "openai/gpt-oss-20b",
    choices: [{ message: { content }, finish_reason }],
    usage: { prompt_tokens: 600, completion_tokens: 400, completion_tokens_details: { reasoning_tokens: 398 } },
  });
const ask = (options = {}) => callGroq({ messages: [{ role: "user", content: "a private question" }], ...options });
const sent = () => JSON.parse(fetchMock.mock.calls[0][1].body);

beforeEach(() => {
  vi.stubEnv("GROQ_API_KEY", "secret-key");
  vi.stubGlobal("fetch", fetchMock.mockReset());
  vi.mocked(logger.warn).mockClear();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("callGroq", () => {
  it("asks the text model to reason little and leaves room for it on top of the answer", async () => {
    fetchMock.mockResolvedValue(answer("Hello"));
    await ask({ maxTokens: 400 });
    expect(sent()).toMatchObject({ reasoning_effort: "low", include_reasoning: false });
    expect(sent().max_completion_tokens).toBeGreaterThanOrEqual(400 + 1000);
    expect(sent()).not.toHaveProperty("max_tokens");
  });

  it("sends no reasoning settings to another model, which may reject them", async () => {
    fetchMock.mockResolvedValue(answer("Hello"));
    await ask({ model: GROQ_VISION_MODEL, maxTokens: 400 });
    expect(sent().max_completion_tokens).toBe(400);
    expect(sent()).not.toHaveProperty("reasoning_effort");
    expect(sent()).not.toHaveProperty("include_reasoning");
  });

  it("asks once more after an empty answer, and logs counts but no text or key", async () => {
    fetchMock.mockResolvedValueOnce(answer("", "length")).mockResolvedValueOnce(answer("A good answer"));
    await expect(ask()).resolves.toMatchObject({ content: "A good answer" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(logger.warn).toHaveBeenCalledExactlyOnceWith(
      "[groq] Empty answer",
      expect.objectContaining({ finish_reason: "length", completion_tokens: 400, reasoning_tokens: 398 }),
    );
    expect(JSON.stringify(vi.mocked(logger.warn).mock.calls)).not.toMatch(/private question|secret-key/);
  });

  it("gives up after two empty answers", async () => {
    fetchMock.mockImplementation(async () => answer(null, "length"));
    await expect(ask()).rejects.toThrow("Empty response from Groq");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not ask again once the time is used up", async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation(async () => {
      vi.advanceTimersByTime(9_000); // the budget is 80% of the timeout
      return answer("");
    });
    await expect(ask({ timeout: 10_000 })).rejects.toThrow("Empty response from Groq");
    expect(fetchMock).toHaveBeenCalledOnce();
    vi.useRealTimers();
  });
});
