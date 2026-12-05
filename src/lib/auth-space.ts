"use client";

import {
  SpaceErrorSchema,
  SpaceResponseSchema,
  type SpaceError,
  type SpaceResponse,
} from "@/lib/contracts";
import { generateHandle } from "@/lib/crypto/handle";

// Client side of CLAUDE.md §7. Only a handle and a phrase ever leave the phone.

export type SpaceResult = { ok: true; data: SpaceResponse } | { ok: false; error: SpaceError["error"] | "offline" };

async function post(path: string, body: unknown): Promise<SpaceResult> {
  try {
    const res = await fetch(path, {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    const json: unknown = await res.json().catch(() => null);
    if (res.ok) {
      const data = SpaceResponseSchema.safeParse(json);
      return data.success ? { ok: true, data: data.data } : { ok: false, error: "server_error" };
    }
    const err = SpaceErrorSchema.safeParse(json);
    return { ok: false, error: err.success ? err.data.error : "server_error" };
  } catch {
    return { ok: false, error: "offline" };
  }
}

/** First entry: anonymous session with her handle. Safe to call again. */
export function startSpace(handle: string) {
  return post("/api/space/start", { handle });
}

/**
 * "Keep my space". If her handle is already kept by someone else, a new one is drawn
 * (up to 3 times); the result says which handle she now has.
 */
export async function keepSpace(handle: string, phrase: string): Promise<SpaceResult> {
  let current = handle;
  for (let attempt = 0; attempt < 3; attempt++) {
    const started = await startSpace(current);
    if (!started.ok) return started;
    if (started.data.kept) return { ok: false, error: "not_anonymous" };
    const kept = await post("/api/space/keep", { handle: current, phrase });
    if (kept.ok || kept.error !== "handle_taken") return kept;
    current = generateHandle();
  }
  return { ok: false, error: "handle_taken" };
}

/** "Come back with my phrase". */
export function returnToSpace(handle: string, phrase: string) {
  return post("/api/space/return", { handle, phrase });
}
