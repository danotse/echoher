import "server-only";
import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { and, count, eq, inArray, lte } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { comment, story, user } from "@/db/schema";
import type { ApiError, Comment, StorySummary } from "@/lib/contracts";
import { isLocale } from "@/i18n/config";
import { excerptOf, readMinutes, splitStory } from "./text";

// Community stories: zero identity (safety rule 6). No user id, handle or place is stored on a
// story or a community comment, and nothing links a story to her private space. Her only proof
// of authorship is the delete token kept on her phone; the server stores its hash.

export const noStore = { "Cache-Control": "no-store" };

export function apiError(error: ApiError["error"], status: number) {
  return NextResponse.json({ error, showCrisisCard: false } satisfies ApiError, { status, headers: noStore });
}

/** 30–120 minutes, so the time a story appears can't be matched to when she wrote it. */
export function randomPublishAfter(now = Date.now()): Date {
  return new Date(now + randomInt(30, 121) * 60_000);
}

export function newDeleteToken(): { token: string; hash: string } {
  const token = randomBytes(24).toString("base64url");
  return { token, hash: hashToken(token) };
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function tokenMatches(token: string, hash: string): boolean {
  const a = Buffer.from(hashToken(token), "hex");
  const b = Buffer.from(hash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Published and past its random delay. */
export const visible = (now: Date) => and(eq(story.status, "published"), lte(story.publishAfter, now));

type StoryRow = typeof story.$inferSelect;

export function summaryOf(row: StoryRow, commentCount: number): StorySummary {
  const { title, rest } = splitStory(row.bodyClean);
  return {
    id: row.id,
    title,
    excerpt: excerptOf(rest),
    locale: isLocale(row.locale) ? row.locale : "am",
    readMinutes: readMinutes(row.bodyClean),
    commentCount,
    sample: false,
    // The random publish time, not the time she wrote it.
    createdAt: row.publishAfter.toISOString(),
  };
}

export async function publishedCommentCounts(storyIds: string[]): Promise<Map<string, number>> {
  if (!storyIds.length) return new Map();
  const rows = await db
    .select({ storyId: comment.storyId, n: count() })
    .from(comment)
    .where(and(inArray(comment.storyId, storyIds), eq(comment.status, "published")))
    .groupBy(comment.storyId);
  return new Map(rows.map((r) => [r.storyId, r.n]));
}

export async function toComment(row: typeof comment.$inferSelect): Promise<Comment> {
  let counselorInitial: string | null = null;
  if (row.authorRole === "counselor" && row.counselorId) {
    const [staff] = await db.select({ name: user.name }).from(user).where(eq(user.id, row.counselorId)).limit(1);
    counselorInitial = staff?.name.trim().charAt(0).toUpperCase() || null;
  }
  return {
    id: row.id,
    body: row.body,
    authorRole: row.authorRole,
    counselorInitial,
    createdAt: row.createdAt.toISOString(),
  };
}
