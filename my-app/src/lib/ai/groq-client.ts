/**
 * Groq AI Client — shared utility for making Groq API calls.
 *
 * Consolidates API key validation, request construction, error handling,
 * response parsing, and retry logic so individual route handlers don't
 * duplicate this code.
 *
 * Retry policy (exponential backoff with jitter):
 *   - Max 3 retries on transient failures (5xx, 429 rate limits, network errors)
 *   - One retry, straight away, when the model answers with no text
 *   - No retry on 4xx client errors (400, 401, 422, etc.)
 *   - Backoff: 1s, 2s, 4s with +-25% jitter
 *   - Total retry budget capped at 80% of caller's timeout
 */

import { setTimeout as sleep } from "node:timers/promises";
import { logger } from "@/lib/logger";
import { captureLLMCall } from "./posthog-llm";

const GROQ_API_BASE = "https://api.groq.com/openai/v1/chat/completions";

/**
 * Live models on our Groq plan (verified against /v1/models).
 * Single source of truth — import these instead of hardcoding IDs,
 * so the next model retirement is a one-line change.
 */
export const GROQ_TEXT_MODEL = "openai/gpt-oss-20b";
export const GROQ_VISION_MODEL = "qwen/qwen3.8-27b";

/**
 * gpt-oss always reasons before it answers, and that hidden reasoning is taken
 * from the same token limit as the answer: a long one leaves no text at all.
 * So it is asked to reason little, and gets this much room on top of the
 * answer's own limit. Groq rejects a reasoning_effort a model does not know
 * with a 400, so only gpt-oss is sent these settings.
 */
const REASONING_ROOM = 1024;
const isGptOss = (model: string) => model.startsWith("openai/gpt-oss-");

const MAX_RETRIES = 3;
const BASE_DELAY_MS = 1000;

interface GroqMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface GroqOptions {
  model?: string;
  messages: GroqMessage[];
  /** Room for the answer itself; reasoning gets its own on top. default 500. */
  maxTokens?: number;
  temperature?: number;
  /** Per-call timeout (not total). default 15s. */
  timeout?: number;
  /** Feature name for PostHog LLM observability. */
  feature?: string;
}

interface GroqResult {
  content: string;
  model: string;
  usage?: { prompt_tokens: number; completion_tokens: number; total_tokens: number };
}

/**
 * Exponential backoff with +-25% jitter.
 * Returns milliseconds to wait before the next retry.
 */
function backoffMs(attempt: number): number {
  const delay = BASE_DELAY_MS * Math.pow(2, attempt - 1); // 1s, 2s, 4s
  const jitter = delay * 0.25; // +-25%
  return Math.round(delay - jitter + Math.random() * jitter * 2);
}

/**
 * Returns true for HTTP status codes that are safe to retry.
 */
function isRetryableStatus(status: number): boolean {
  if (status >= 500) return true;  // Server errors
  if (status === 429) return true; // Rate limited
  return false;
}

/**
 * Returns true for fetch errors that are safe to retry (network blips).
 */
function isRetryableError(err: unknown): boolean {
  // fetch throws TypeError for network failures, DNS issues
  if (err instanceof TypeError) return true;
  // DOMException covers AbortError (manual abort) and TimeoutError (AbortSignal.timeout)
  if (err instanceof DOMException) return true;
  return false;
}

/**
 * Call Groq's chat completions API with automatic retry.
 * Throws if GROQ_API_KEY is not configured or the API returns an unrecoverable error.
 */
export async function callGroq(options: GroqOptions): Promise<GroqResult> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error("GROQ_API_KEY not configured. Set it in your .env.local file.");
  }

  const perCallTimeout = options.timeout ?? 15_000;
  // Keep 20% of the timeout as buffer for retry logic overhead
  const retryBudgetMs = Math.floor(perCallTimeout * 0.8);
  const deadline = Date.now() + retryBudgetMs;

  const model = options.model ?? GROQ_TEXT_MODEL;
  let lastError: Error | null = null;
  let gotEmptyAnswer = false;

  for (let attempt = 1; attempt <= MAX_RETRIES + 1; attempt++) {
    // Check deadline before each attempt
    if (Date.now() >= deadline) {
      break;
    }

    // Shrink per-call timeout as we approach the deadline
    const remaining = deadline - Date.now();
    const callTimeout = Math.min(perCallTimeout, Math.max(1_000, remaining));

    try {
      const res = await fetch(GROQ_API_BASE, {
        signal: AbortSignal.timeout(callTimeout),
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: options.messages,
          max_completion_tokens: (options.maxTokens ?? 500) + (isGptOss(model) ? REASONING_ROOM : 0),
          temperature: options.temperature ?? 0.7,
          ...(isGptOss(model) && { reasoning_effort: "low", include_reasoning: false }),
        }),
      });

      if (res.ok) {
        const json = await res.json();
        const choice = json.choices?.[0];
        const content: string = choice?.message?.content?.trim() ?? "";

        if (!content || choice.finish_reason === "length") {
          // Counts only: never the messages or the answer.
          logger.warn(content ? "[groq] Answer was cut off" : "[groq] Empty answer", {
            model,
            finish_reason: choice?.finish_reason,
            prompt_tokens: json.usage?.prompt_tokens,
            completion_tokens: json.usage?.completion_tokens,
            reasoning_tokens: json.usage?.completion_tokens_details?.reasoning_tokens,
          });
        }
        if (!content) {
          lastError = new Error("Empty response from Groq");
          if (gotEmptyAnswer) break;
          gotEmptyAnswer = true;
          continue;
        }

        const result = {
          content,
          model: json.model ?? model,
          usage: json.usage ?? undefined,
        };

        // Track LLM call for PostHog AI observability
        captureLLMCall({
          model: result.model,
          input_tokens: json.usage?.prompt_tokens ?? 0,
          output_tokens: json.usage?.completion_tokens ?? 0,
          latency_ms: Date.now() - (deadline - retryBudgetMs),
          success: true,
          feature: options.feature ?? "unknown",
        });

        return result;
      }

      // Non-ok response — check if retryable
      if (isRetryableStatus(res.status) && attempt <= MAX_RETRIES) {
        const errorText = await res.text();
        lastError = new Error(`Groq API returned ${res.status}: ${errorText.slice(0, 200)}`);

        const waitMs = backoffMs(attempt);
        if (Date.now() + waitMs < deadline) {
          await sleep(waitMs);
          continue;
        }
        break;
      }

      // Non-retryable status — fail immediately
      const errorText = await res.text();
      throw new Error(`Groq API returned ${res.status}: ${errorText.slice(0, 200)}`);

    } catch (err) {
      // Network / timeout errors are retryable
      if (isRetryableError(err) && attempt <= MAX_RETRIES) {
        lastError = err instanceof Error ? err : new Error(String(err));

        const waitMs = backoffMs(attempt);
        if (Date.now() + waitMs < deadline) {
          await sleep(waitMs);
          continue;
        }
        break;
      }

      // Non-retryable fetch error — rethrow
      throw err;
    }
  }

  // All retries exhausted
  throw lastError ?? new Error("Groq API request failed after retries");
}
