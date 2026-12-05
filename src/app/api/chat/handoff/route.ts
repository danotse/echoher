import { and, eq, ne, sql } from "drizzle-orm";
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
  const locale = request.headers.get("cookie")?.match(/(?:^|;\s*)NEXT_LOCALE=(am|om|en)(?:;|$)/)?.[1];
  const sharedFields: SharedFields = {
    facts: [...new Set(facts.map((f) => stripIdentifiers(f).trim()).filter(Boolean))],
    summary,
    transcript,
    sharedAt: new Date().toISOString(),
  };
  const queued = { ...sharedFields, ...(locale ? { _locale: locale } : {}), _queuedAt: sharedFields.sharedAt };
  const [updated] = await db
    .update(conversation)
    .set({
      status: sql`case when ${conversation.assignedCounselorId} is null then 'waiting'::conversation_status else 'with_counselor'::conversation_status end`,
      sharedFields: sql`${conversation.sharedFields} || ${JSON.stringify(queued)}::jsonb`,
      lastActivityAt: new Date(),
    })
    .where(and(eq(conversation.id, convo.id), ne(conversation.status, "closed")))
    .returning({ status: conversation.status });
  if (!updated) return NextResponse.json({ error: "not_found", showCrisisCard: false }, { status: 404 });
  const status = updated.status === "with_counselor" ? "with_counselor" : "waiting";
  return NextResponse.json({ conversationId: convo.id, status } satisfies HandoffResponse);
}
