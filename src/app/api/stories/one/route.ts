import { and, asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { comment, story } from "@/db/schema";
import { isLocale } from "@/i18n/config";
import type { StoryDetail } from "@/lib/contracts";
import { allow, clientAddress } from "@/lib/rate-limit";
import { isSampleId, sampleStory } from "@/lib/stories/samples";
import { apiError, noStore, summaryOf, toComment, visible } from "@/lib/stories/server";
import { splitStory } from "@/lib/stories/text";

export async function GET(request: Request) {
  if (!(await allow("stories-list", clientAddress(request.headers), 60, "1 m"))) return apiError("rate_limited", 429);
  const params = new URL(request.url).searchParams;
  const id = params.get("id") ?? "";
  const localeParam = params.get("locale");
  const locale = isLocale(localeParam) ? localeParam : "am";
  if (!id || id.length > 64) return apiError("bad_request", 400);

  if (isSampleId(id)) {
    const sample = sampleStory(id, locale);
    return sample ? NextResponse.json(sample, { headers: noStore }) : apiError("not_found", 404);
  }

  const [row] = await db.select().from(story).where(and(eq(story.id, id), visible(new Date()))).limit(1);
  if (!row) return apiError("not_found", 404);
  const rows = await db
    .select()
    .from(comment)
    .where(and(eq(comment.storyId, row.id), eq(comment.status, "published")))
    .orderBy(asc(comment.createdAt))
    .limit(100);
  const comments = await Promise.all(rows.map(toComment));
  const body: StoryDetail = {
    ...summaryOf(row, comments.length),
    body: splitStory(row.bodyClean).rest,
    counselorReplies: row.counselorReplies,
    comments,
  };
  return NextResponse.json(body, { headers: noStore });
}
