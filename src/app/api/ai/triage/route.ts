import { eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { conversation } from "@/db/schema";
import { TriageRequestSchema, type TriageResponse } from "@/lib/contracts";
import { AiUnavailableError } from "@/lib/ai/models";
import { triageConversation } from "@/lib/ai/tasks";
import { higherRisk, openConversation, recentMessages, survivorSession } from "@/lib/chat/server";
import { allow } from "@/lib/rate-limit";

// Structured triage after each message (CLAUDE.md §9). Updates the conversation for the
// counselor queue; returns only what her screen needs.
export const maxDuration = 30;

export async function POST(request: Request) {
  const session = await survivorSession(request.headers);
  if (!session) return NextResponse.json({ error: "unauthorized", showCrisisCard: false }, { status: 401 });
  if (!(await allow("ai-triage-user", session.user.id, 20, "5 m"))) {
    return NextResponse.json({ error: "rate_limited", showCrisisCard: false }, { status: 429 });
  }

  const parsed = TriageRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad_request", showCrisisCard: false }, { status: 400 });
  const convo = await openConversation(session.user.id, parsed.data.conversationId);
  if (!convo) return NextResponse.json({ error: "not_found", showCrisisCard: false }, { status: 404 });

  try {
    // Stored messages are already stripped of identifiers.
    const triage = await triageConversation(await recentMessages(convo.id));
    const riskLevel = higherRisk(convo.riskLevel, triage.riskLevel);
    const needsHuman = triage.needsHuman || riskLevel === "urgent";
    await db
      .update(conversation)
      .set({
        riskLevel: sql`least(${conversation.riskLevel}, ${riskLevel}::risk_level)`,
        ...(needsHuman ? {
          sharedFields: sql`${conversation.sharedFields} || jsonb_build_object('_needsHuman', true, '_queuedAt',
            coalesce(${conversation.sharedFields}->>'_queuedAt', ${conversation.sharedFields}->>'sharedAt', ${new Date().toISOString()}::text))`,
        } : {}),
        abuseTypes: [...new Set([...convo.abuseTypes, ...triage.abuseTypes])],
        aiSummary: triage.summary,
      })
      .where(eq(conversation.id, convo.id));
    return NextResponse.json({
      riskLevel,
      needsHuman,
      suggestedContentIds: triage.suggestedContentIds,
      keyFacts: triage.keyFacts.slice(0, 5),
    } satisfies TriageResponse);
  } catch (error) {
    if (!(error instanceof AiUnavailableError)) throw error;
    // Triage failed: her screen offers a person and 7711 rather than guessing.
    return NextResponse.json({ error: "server_error", showCrisisCard: true }, { status: 503 });
  }
}
