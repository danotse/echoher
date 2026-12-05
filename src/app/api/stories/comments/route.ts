import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { comment, story } from "@/db/schema";
import { AiUnavailableError } from "@/lib/ai/models";
import { moderateComment } from "@/lib/ai/tasks";
import { auth } from "@/lib/auth";
import { CreateCommentRequestSchema, type CreateCommentResponse } from "@/lib/contracts";
import { allow, clientAddress } from "@/lib/rate-limit";
import { isSampleId } from "@/lib/stories/samples";
import { apiError, noStore, toComment, visible } from "@/lib/stories/server";

// Comments are moderated before they appear (allow | block); blocked ones are never stored.
// Community comments store no identity. A signed-in counselor's reply is labelled COUNSELOR,
// and only on stories where she chose "Let counselors reply".
export const maxDuration = 30;

export async function POST(request: Request) {
  if (!(await allow("stories-comment", clientAddress(request.headers), 10, "10 m"))) return apiError("rate_limited", 429);
  const parsed = CreateCommentRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError("bad_request", 400);
  const { storyId, body, locale } = parsed.data;
  if (isSampleId(storyId)) return apiError("bad_request", 409);

  const [row] = await db.select().from(story).where(and(eq(story.id, storyId), visible(new Date()))).limit(1);
  if (!row) return apiError("not_found", 404);

  const session = await auth.api.getSession({ headers: request.headers }).catch(() => null);
  const asCounselor = session?.user.role === "counselor";
  if (asCounselor && !row.counselorReplies) return apiError("forbidden", 403);

  let decision: "allow" | "block" = "block";
  let reason: string | null = null;
  try {
    const result = await moderateComment(body, locale);
    decision = result.decision;
    reason = result.reason;
  } catch (error) {
    if (!(error instanceof AiUnavailableError)) throw error;
    // Fails closed: nothing appears unless it was reviewed.
    reason = null;
  }
  if (decision === "block") {
    const blocked: CreateCommentResponse = { result: "blocked", comment: null, reason };
    return NextResponse.json(blocked, { headers: noStore });
  }

  const [created] = await db
    .insert(comment)
    .values({
      storyId: row.id,
      body,
      authorRole: asCounselor ? "counselor" : "community",
      counselorId: asCounselor && session ? session.user.id : null,
      status: "published",
    })
    .returning();
  const published: CreateCommentResponse = { result: "published", comment: await toComment(created), reason: null };
  return NextResponse.json(published, { status: 201, headers: noStore });
}
