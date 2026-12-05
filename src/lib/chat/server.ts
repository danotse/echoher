import "server-only";
import { and, desc, eq, gt, gte, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { conversation, message, user } from "@/db/schema";
import { auth } from "@/lib/auth";
import type { Locale } from "@/i18n/config";
import {
  SharedFieldsSchema,
  type ChatMessage,
  type CounselorConversation,
  type RiskLevel,
  type SharedFields,
} from "@/lib/contracts";

// Her side of conversations. Survivors only ever touch their own rows.

export async function survivorSession(headers: Headers) {
  const session = await auth.api.getSession({ headers });
  return session && session.user.role === "survivor" ? session : null;
}

export async function openConversation(userId: string, conversationId?: string) {
  const where = conversationId
    ? and(eq(conversation.id, conversationId), eq(conversation.survivorUserId, userId))
    : and(eq(conversation.survivorUserId, userId), ne(conversation.status, "closed"));
  const [row] = await db.select().from(conversation).where(where).orderBy(desc(conversation.lastActivityAt)).limit(1);
  return row ?? null;
}

export async function openOrCreateConversation(userId: string, conversationId?: string) {
  const existing = await openConversation(userId, conversationId);
  if (existing && existing.status !== "closed") return existing;
  const [created] = await db.insert(conversation).values({ survivorUserId: userId }).returning();
  return created;
}

export async function addMessage(conversationId: string, sender: ChatMessage["sender"], body: string, locale?: Locale) {
  const [row] = await db.insert(message).values({ conversationId, sender, body }).returning();
  await db.update(conversation).set({
    lastActivityAt: new Date(),
    ...(locale ? { sharedFields: sql`${conversation.sharedFields} || ${JSON.stringify({ _locale: locale })}::jsonb` } : {}),
  }).where(eq(conversation.id, conversationId));
  return row;
}

export async function recentMessages(conversationId: string, limit = 12) {
  const rows = await db
    .select()
    .from(message)
    .where(eq(message.conversationId, conversationId))
    .orderBy(desc(message.id))
    .limit(limit);
  return rows.reverse();
}

export async function messagesAfter(conversationId: string, afterId = 0) {
  return db
    .select()
    .from(message)
    .where(and(eq(message.conversationId, conversationId), gt(message.id, afterId)))
    .orderBy(message.id);
}

const RANK: Record<RiskLevel, number> = { info: 0, support: 1, urgent: 2 };

/** Risk only goes up inside a conversation; a counselor decides when it is lower. */
export function higherRisk(current: RiskLevel, next: RiskLevel): RiskLevel {
  return RANK[next] > RANK[current] ? next : current;
}

export async function markUrgent(conversationId: string) {
  await db.update(conversation).set({ riskLevel: "urgent", lastActivityAt: new Date() }).where(eq(conversation.id, conversationId));
}

export function toChatMessage(row: typeof message.$inferSelect): ChatMessage {
  return { id: row.id, sender: row.sender, body: row.body, createdAt: row.createdAt.toISOString() };
}

// ---------------------------------------------------------------------------
// Consent: what a counselor may see (safety rules 7 and 8). Owner B's counselor endpoints
// must build their responses with these two functions only.
// ---------------------------------------------------------------------------

type ConversationRow = typeof conversation.$inferSelect;

/** Her stored choices; anything missing or malformed means nothing was shared. */
export function sharedFieldsOf(row: Pick<ConversationRow, "sharedFields">): SharedFields | null {
  const parsed = SharedFieldsSchema.safeParse(row.sharedFields);
  return parsed.success ? parsed.data : null;
}

/** The counselor's view of a conversation: her handle, risk, and only what she chose to share. */
export function counselorView(row: ConversationRow, handle: string): CounselorConversation {
  const shared = sharedFieldsOf(row);
  return {
    conversationId: row.id,
    handle,
    riskLevel: row.riskLevel,
    duressAlertAt: row.duressAlertAt?.toISOString() ?? null,
    status: row.status,
    facts: shared?.facts ?? [],
    summary: shared?.summary ? row.aiSummary : null,
    transcriptShared: shared?.transcript ?? false,
    sharedAt: shared?.sharedAt ?? null,
    lastActivityAt: row.lastActivityAt.toISOString(),
  };
}

/**
 * Messages a counselor may read: everything if she shared her chat with Echo, otherwise
 * only messages from the moment she asked for a person. Nothing before she consented.
 */
export async function counselorVisibleMessages(row: ConversationRow, afterId = 0) {
  const shared = sharedFieldsOf(row);
  if (!shared) return [];
  const conditions = [eq(message.conversationId, row.id), gt(message.id, afterId)];
  if (!shared.transcript) conditions.push(gte(message.createdAt, new Date(shared.sharedAt)));
  return db.select().from(message).where(and(...conditions)).orderBy(message.id);
}

/** First letter of the assigned counselor's name, for "Counselor M." on her screen. */
export async function counselorInitial(row: Pick<ConversationRow, "assignedCounselorId">): Promise<string | null> {
  if (!row.assignedCounselorId) return null;
  const [staff] = await db.select({ name: user.name }).from(user).where(eq(user.id, row.assignedCounselorId)).limit(1);
  return staff?.name.trim().charAt(0).toUpperCase() || null;
}
