import "server-only";
import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { referral } from "@/db/schema";
import type { ApiError } from "@/lib/contracts";
import { normalizeCode } from "./crypto";

// Her side of referrals. Survivors only ever touch rows where survivorUserId is theirs.

export const privateHeaders = { "Cache-Control": "private, no-store" };

export function apiError(error: ApiError["error"], status: number) {
  return NextResponse.json({ error, showCrisisCard: false } satisfies ApiError, { status, headers: privateHeaders });
}

/** sha256(`${code}:${pepper}`), the same format as db/seed.ts. Null if the pepper is not set. */
export function hashCode(code: string): string | null {
  const pepper = process.env.REFERRAL_CODE_PEPPER;
  if (!pepper) return null;
  return createHash("sha256").update(`${normalizeCode(code)}:${pepper}`).digest("hex");
}

export async function ownReferral(userId: string, referralId: string) {
  const [row] = await db
    .select()
    .from(referral)
    .where(and(eq(referral.id, referralId), eq(referral.survivorUserId, userId)))
    .limit(1);
  return row ?? null;
}

export const DAY_MS = 24 * 60 * 60 * 1000;

/** True if Postgres refused the insert/update because the code hash already exists. */
export function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== "object" || !error) return false;
  if ("code" in error && error.code === "23505") return true;
  return error instanceof Error && typeof error.cause === "object" &&
    error.cause !== null && "code" in error.cause && error.cause.code === "23505";
}
