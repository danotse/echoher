import "server-only";
import { google } from "@ai-sdk/google";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { generateText, Output, streamText, type LanguageModel, type ModelMessage } from "ai";
import type { z } from "zod";

// Model selection and the fail-safe timing rules (CLAUDE.md §5, §9).
// Models come only from env vars. No temperature/topP/topK is set.

export const AI_TIMEOUT_MS = 8000;
export const LISTENER_MAX_TOKENS = 350;
export const TASK_MAX_TOKENS = 1200;

/** Thrown when every model failed: the caller shows the crisis card. */
export class AiUnavailableError extends Error {
  constructor(cause?: unknown) {
    super("ai_unavailable", { cause });
  }
}

type Role = "listener" | "fast";

function modelIds(role: Role): string[] {
  const primary = role === "listener" ? process.env.AI_LISTENER_MODEL : process.env.AI_FAST_MODEL;
  return [primary, process.env.AI_FALLBACK_MODEL].filter((id): id is string => Boolean(id?.trim())).map((id) => id.trim());
}

let openrouter: ReturnType<typeof createOpenRouter> | null = null;

function resolve(id: string): LanguageModel {
  if (process.env.AI_PROVIDER === "google") {
    // Emergency backup: the personal Gemini key. OpenRouter ids look like "google/<model>".
    return google(id.replace(/^google\//, ""));
  }
  openrouter ??= createOpenRouter({ apiKey: process.env.OPENROUTER_API_KEY });
  return openrouter(id);
}

// Reasoning models spend output tokens on hidden "thinking" before any words. With the short
// listener budget (350) google/gemini-4-hydrogen used all of it on thinking and returned no
// text at all (finish "length"), so every reply silently came from the fallback model and the
// fail-safe showed whenever that was slow. Its thinking cannot be disabled ("reasoning is
// mandatory"), so we ask for low effort and allow room for thinking + the short reply.
// The prompt still asks for under 70 words.
const isGoogle = () => process.env.AI_PROVIDER === "google";
const REASONING_HEADROOM = 3;

function providerOptions(): Parameters<typeof streamText>[0]["providerOptions"] {
  return isGoogle()
    ? { google: { thinkingConfig: { thinkingBudget: 0 } } }
    : { openrouter: { reasoning: { effort: "low" } } };
}

const outputCap = (base: number) => base * REASONING_HEADROOM;

/** Primary then fallback models for a role (just the Gemini ones when AI_PROVIDER=google). */
function chain(role: Role): LanguageModel[] {
  let ids = modelIds(role);
  if (process.env.AI_PROVIDER === "google") {
    ids = ids.filter((id) => id.startsWith("google/") || !id.includes("/"));
  }
  return [...new Set(ids)].map(resolve);
}

/**
 * Starts a listener stream. Resolves once the first words arrive (within 8 s), trying the
 * fallback model if the primary errors, refuses, or is too slow. Rejects with
 * AiUnavailableError if nothing answers.
 */
export async function streamListener(args: {
  instructions: string;
  messages: ModelMessage[];
}): Promise<AsyncIterable<string>> {
  let lastError: unknown;
  for (const model of chain("listener")) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);
    try {
      const result = streamText({
        model,
        instructions: args.instructions,
        messages: args.messages,
        maxOutputTokens: outputCap(LISTENER_MAX_TOKENS),
        maxRetries: 0,
        abortSignal: controller.signal,
        providerOptions: providerOptions(),
        // Stream errors are reported here, not thrown: keep the real cause for the logs.
        onError: ({ error }) => {
          lastError = error;
        },
      });
      const iterator = result.textStream[Symbol.asyncIterator]();
      let first = await iterator.next();
      while (!first.done && first.value.trim() === "") first = await iterator.next();
      clearTimeout(timer);
      if (first.done) {
        const reason = await Promise.resolve(result.finishReason).catch(() => "unknown");
        throw lastError ?? new Error(`empty reply (finish: ${reason})`);
      }
      return (async function* () {
        yield first.value;
        for (let next = await iterator.next(); !next.done; next = await iterator.next()) yield next.value;
        const reason = await result.finishReason;
        if (reason === "content-filter" || reason === "error") throw new Error(`finish: ${reason}`);
      })();
    } catch (error) {
      clearTimeout(timer);
      controller.abort();
      lastError = error;
    }
  }
  throw new AiUnavailableError(lastError);
}

/** Structured output with the fast model, 8 s per attempt, then the fallback. */
export async function generateStructured<T>(args: {
  schema: z.ZodType<T>;
  instructions: string;
  prompt: string;
}): Promise<T> {
  let lastError: unknown;
  for (const model of chain("fast")) {
    try {
      const result = await generateText({
        model,
        instructions: args.instructions,
        prompt: args.prompt,
        output: Output.object({ schema: args.schema }),
        maxOutputTokens: outputCap(TASK_MAX_TOKENS),
        maxRetries: 0,
        abortSignal: AbortSignal.timeout(AI_TIMEOUT_MS),
        providerOptions: providerOptions(),
      });
      return args.schema.parse(result.output);
    } catch (error) {
      lastError = error;
    }
  }
  throw new AiUnavailableError(lastError);
}
