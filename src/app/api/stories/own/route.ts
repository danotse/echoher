import { inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { story } from "@/db/schema";
import { OwnStoriesRequestSchema, type OwnStoriesResponse } from "@/lib/contracts";
import { allow, clientAddress } from "@/lib/rate-limit";
import { apiError, noStore, tokenMatches } from "@/lib/stories/server";
import { splitStory } from "@/lib/stories/text";

// "Your stories": her phone proves each story with its delete token. Nothing is stored.
export async function POST(request: Request) {
  if (!(await allow("stories-own", clientAddress(request.headers), 30, "1 m"))) return apiError("rate_limited", 429);
  const parsed = OwnStoriesRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError("bad_request", 400);
  const wanted = parsed.data.stories;
  const rows = wanted.length
    ? await db.select().from(story).where(inArray(story.id, wanted.map((s) => s.storyId)))
    : [];
  const byId = new Map(rows.map((r) => [r.id, r]));
  const now = Date.now();
  const body: OwnStoriesResponse = {
    stories: wanted.map(({ storyId, deleteToken }) => {
      const row = byId.get(storyId);
      if (!row || !tokenMatches(deleteToken, row.deleteTokenHash)) return { storyId, title: "", status: "gone" };
      const status =
        row.status === "rejected" ? "rejected" : row.status === "published" && row.publishAfter.getTime() <= now ? "published" : "in_review";
      return { storyId, title: splitStory(row.bodyClean).title, status };
    }),
  };
  return NextResponse.json(body, { headers: noStore });
}
