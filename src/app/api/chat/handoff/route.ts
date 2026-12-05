import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { conversation } from "@/db/schema";
import { HandoffRequestSchema, type HandoffResponse, type SharedFields } from "@/lib/contracts";
import { stripIdentifiers } from "@/lib/ai/strip";
import { openOrCreateConversation, survivorSession } from "@/lib/chat/server";
import { allow } from "@/lib/rate-limit";

// "Request a person": her explicit action puts the conversation in the counselor queue with
// exactly what she chose to share (safety rules 7 and 8), stored in conversation.sharedFields.
export async function POST(request: Request) {
  const session = await survivorSession(request.headers);
  if (!session) return NextResponse.json({ error: "unauthorized", showCrisisCard: false }, { status: 401 });
  if (!(await allow("chat-handoff-user", session.user.id, 10, "10 m"))) {
    return NextResponse.json({ error: "rate_limited", showCrisisCard: false }, { status: 429 });
  }
  const parsed = HandoffRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad_request", showCrisisCard: false }, { status: 400 });

  const convo = await openOrCreateConversation(session.user.id, parsed.data.conversationId);
  if (convo.status === "with_counselor") {
    return NextResponse.json({ conversationId: convo.id, status: "with_counselor" } satisfies HandoffResponse);
  }
  const { facts, summary, transcript } = parsed.data.shared;
  const sharedFields: SharedFields = {
    facts: [...new Set(facts.map((f) => stripIdentifiers(f).trim()).filter(Boolean))],
    summary,
    transcript,
    sharedAt: new Date().toISOString(),
  };
  await db
    .update(conversation)
    .set({ status: "waiting", sharedFields, lastActivityAt: new Date() })
    .where(eq(conversation.id, convo.id));
  return NextResponse.json({ conversationId: convo.id, status: "waiting" } satisfies HandoffResponse);
}
