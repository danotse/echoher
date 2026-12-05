import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

// Shared rate limiter (Upstash). Keys are hashed and expire with the window, so no
// identifier is kept. Without Upstash env vars (local dev) it falls back to memory.

type Window = `${number} ${"s" | "m" | "h"}`;

const redis =
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN ? Redis.fromEnv() : null;

const limiters = new Map<string, Ratelimit>();
const memory = new Map<string, number>();

function limiter(name: string, limit: number, window: Window): Ratelimit {
  const id = `${name}:${limit}:${window}`;
  let rl = limiters.get(id);
  if (!rl) {
    rl = new Ratelimit({
      redis: redis ?? (undefined as never),
      limiter: Ratelimit.slidingWindow(limit, window),
      prefix: `rl:${name}`,
      ephemeralCache: memory,
    });
    limiters.set(id, rl);
  }
  return rl;
}

const fallbackHits = new Map<string, number[]>();

function windowMs(window: Window): number {
  const [n, unit] = window.split(" ") as [string, "s" | "m" | "h"];
  return Number(n) * { s: 1000, m: 60_000, h: 3_600_000 }[unit];
}

async function hashKey(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** True if this call is allowed. `key` is hashed before it is stored anywhere. */
export async function allow(name: string, key: string, limit: number, window: Window): Promise<boolean> {
  const hashed = await hashKey(key);
  if (redis) {
    const { success } = await limiter(name, limit, window).limit(hashed);
    return success;
  }
  const now = Date.now();
  const id = `${name}:${hashed}`;
  const hits = (fallbackHits.get(id) ?? []).filter((t) => now - t < windowMs(window));
  hits.push(now);
  fallbackHits.set(id, hits);
  return hits.length <= limit;
}

/** Client address for rate limiting only; never stored or logged. */
export function clientAddress(headers: Headers): string {
  return headers.get("x-real-ip") ?? headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}
