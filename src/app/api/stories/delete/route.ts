import { eq } from "drizzle-orm";
import { db } from "@/db";
import { story } from "@/db/schema";
import { DeleteStoryRequestSchema } from "@/lib/contracts";
import { allow, clientAddress } from "@/lib/rate-limit";
import { apiError, noStore, tokenMatches } from "@/lib/stories/server";

// She deletes her story with the token on her phone. Its comments go with it (cascade).
export async function POST(request: Request) {
  if (!(await allow("stories-delete", clientAddress(request.headers), 20, "10 m"))) return apiError("rate_limited", 429);
  const parsed = DeleteStoryRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError("bad_request", 400);
  const [row] = await db.select().from(story).where(eq(story.id, parsed.data.storyId)).limit(1);
  if (!row || !tokenMatches(parsed.data.deleteToken, row.deleteTokenHash)) return apiError("not_found", 404);
  await db.delete(story).where(eq(story.id, row.id));
  return new Response(null, { status: 204, headers: noStore });
}
