import { and, eq, ne } from "drizzle-orm";
import { headers } from "next/headers";
import { db } from "@/db";
import { conversation } from "@/db/schema";
import { auth } from "@/lib/auth";

// Silent duress alert (CLAUDE.md §4): flags her open conversation urgent + duress so her
// counselor sees it. Always answers 204 so nothing on her screen changes either way.
export async function POST() {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (session && session.user.role === "survivor") {
      const now = new Date();
      await db
        .update(conversation)
        .set({ duressAlertAt: now, riskLevel: "urgent", lastActivityAt: now })
        .where(and(eq(conversation.survivorUserId, session.user.id), ne(conversation.status, "closed")));
    }
  } catch (error) {
    console.error("duress alert failed", error instanceof Error ? error.message : "unknown");
  }
  return new Response(null, { status: 204 });
}
