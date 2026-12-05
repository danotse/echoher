import { desc } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { story } from "@/db/schema";
import { isLocale } from "@/i18n/config";
import { stripIdentifiers } from "@/lib/ai/strip";
import { CreateStoryRequestSchema, type CreateStoryResponse, type ListStoriesResponse } from "@/lib/contracts";
import { allow, clientAddress } from "@/lib/rate-limit";
import { sampleSummaries } from "@/lib/stories/samples";
import { apiError, newDeleteToken, noStore, publishedCommentCounts, randomPublishAfter, summaryOf, visible } from "@/lib/stories/server";

// Anonymous stories. Never cached (CLAUDE.md §11); no identity in or out.

export async function GET(request: Request) {
  if (!(await allow("stories-list", clientAddress(request.headers), 60, "1 m"))) return apiError("rate_limited", 429);
  const param = new URL(request.url).searchParams.get("locale");
  const locale = isLocale(param) ? param : "am";
  const rows = await db.select().from(story).where(visible(new Date())).orderBy(desc(story.publishAfter)).limit(30);
  const counts = await publishedCommentCounts(rows.map((r) => r.id));
  const body: ListStoriesResponse = {
    stories: [...rows.map((r) => summaryOf(r, counts.get(r.id) ?? 0)), ...sampleSummaries(locale)],
  };
  return NextResponse.json(body, { headers: noStore });
}

export async function POST(request: Request) {
  // Rate limit by address only; the address is hashed by allow() and never stored.
  if (!(await allow("stories-create", clientAddress(request.headers), 3, "1 h"))) return apiError("rate_limited", 429);
  const parsed = CreateStoryRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError("bad_request", 400);

  const { token, hash } = newDeleteToken();
  // She already approved Echo's cleaned text; strip obvious identifiers once more anyway.
  // TODO(decide): a human review queue before publishing. For now the review is the AI
  // cleaning she approved plus the random 30–120 minute delay.
  const [row] = await db
    .insert(story)
    .values({
      bodyClean: stripIdentifiers(parsed.data.body),
      locale: parsed.data.locale,
      status: "published",
      publishAfter: randomPublishAfter(),
      deleteTokenHash: hash,
      counselorReplies: parsed.data.counselorReplies,
    })
    .returning({ id: story.id });
  const body: CreateStoryResponse = { storyId: row.id, deleteToken: token, status: "pending" };
  return NextResponse.json(body, { status: 201, headers: noStore });
}
