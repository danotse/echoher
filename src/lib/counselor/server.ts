import "server-only";
import { and, asc, desc, eq, isNotNull, isNull, ne, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { conversation, counselorAccessLog, organization, providerAccessLog, referral, user } from "@/db/schema";
import { counselorView, counselorVisibleMessages, sharedFieldsOf, toChatMessage } from "@/lib/chat/server";
import { AbuseTypeSchema, LocaleSchema } from "@/lib/contracts";
import { orgSummary } from "@/lib/report/server";
import type { Locale } from "@/i18n/config";
import type { QueueItem } from "./contracts";

type Case = typeof conversation.$inferSelect;
const eligible = or(
  eq(conversation.status, "waiting"), eq(conversation.status, "with_counselor"),
  eq(conversation.riskLevel, "urgent"), isNotNull(conversation.duressAlertAt),
  sql`${conversation.sharedFields}->>'_needsHuman' = 'true'`,
);
const handleColumn = sql<string>`coalesce(${user.username}, ${user.displayUsername})`;
const validHandle = sql`(${handleColumn} ~ '^her-[0-9a-f]{4}$' or ${handleColumn} = 'buna-4821')`;
const wait = sql`coalesce(${conversation.sharedFields}->>'_queuedAt', ${conversation.sharedFields}->>'sharedAt',
  to_char(coalesce(${conversation.duressAlertAt}, ${conversation.lastActivityAt}), 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))`;
const notePrefix = "handoff:";
const assigned = (id: string, staffId: string) => and(
  eq(conversation.id, id), eq(conversation.assignedCounselorId, staffId), ne(conversation.status, "closed"),
);

export function caseLocale(row: Case) {
  return LocaleSchema.safeParse(row.sharedFields._locale).data ?? null;
}

function queueItem(row: Case, handle: string, staffId: string): QueueItem {
  const view = counselorView(row, handle);
  const waitingSince = row.sharedFields._queuedAt;
  const date = typeof waitingSince === "string" ? Date.parse(waitingSince) : Number.NaN;
  return {
    conversationId: view.conversationId,
    handle: view.handle,
    riskLevel: view.riskLevel,
    duressAlertAt: view.duressAlertAt,
    assignment: row.assignedCounselorId === staffId ? "mine" : row.assignedCounselorId ? "taken" : "waiting",
    locale: caseLocale(row),
    // Triage tags are inferred. Reveal categories only when she shared the AI summary.
    abuseTypes: sharedFieldsOf(row)?.summary ? row.abuseTypes.flatMap((tag) => {
      const result = AbuseTypeSchema.safeParse(tag);
      return result.success ? [result.data] : [];
    }) : [],
    waitingSince: Number.isFinite(date) ? new Date(date).toISOString() : view.sharedAt ?? view.duressAlertAt ?? view.lastActivityAt,
  };
}

export async function loadQueue(staffId: string, locale: Locale) {
  const [cases, orgs] = await Promise.all([
    db.select({ row: conversation, handle: handleColumn }).from(conversation)
      .innerJoin(user, eq(user.id, conversation.survivorUserId))
      .where(and(eq(user.role, "survivor"), validHandle, ne(conversation.status, "closed"), eligible))
      .orderBy(sql`${conversation.duressAlertAt} is null`, asc(conversation.riskLevel), asc(wait), asc(conversation.id)).limit(150),
    db.select().from(organization).where(eq(organization.verified, true)).orderBy(organization.id),
  ]);
  return { rows: cases.map(({ row, handle }) => queueItem(row, handle, staffId)), organizations: orgs.map((org) => orgSummary(org, locale)) };
}

export async function claimCase(id: string, staffId: string) {
  const [row] = await db.update(conversation).set({
    assignedCounselorId: staffId,
    status: sql`case when ${conversation.status} = 'waiting' then 'with_counselor'::conversation_status else ${conversation.status} end`,
  }).where(and(eq(conversation.id, id), isNull(conversation.assignedCounselorId), ne(conversation.status, "closed"), eligible,
    sql`exists (select 1 from ${user} where ${user.id} = ${conversation.survivorUserId} and ${user.role} = 'survivor' and ${validHandle})`,
  )).returning({ id: conversation.id });
  return !!row;
}

export async function assignedCase(id: string, staffId: string) {
  const [found] = await db.select({ row: conversation, handle: handleColumn }).from(conversation)
    .innerJoin(user, eq(user.id, conversation.survivorUserId))
    .where(and(assigned(id, staffId), eq(user.role, "survivor"), validHandle)).limit(1);
  return found ?? null;
}

export async function logCase(id: string, staffId: string, action: string) {
  // Check the assignment as part of the mutation, so release cannot create a stray write.
  const result = await db.execute(sql`
    with owned as (select id from ${conversation} where ${assigned(id, staffId)} for update)
    insert into ${counselorAccessLog} (id, counselor_id, conversation_id, action)
    select ${crypto.randomUUID()}, ${staffId}, id, ${action} from owned
    returning id`);
  return typeof result.rows[0]?.id === "string" ? result.rows[0].id : null;
}

const ownReport = (row: Case, staffId: string) => and(
  eq(referral.kind, "report"), eq(referral.survivorUserId, row.survivorUserId),
  eq(referral.proposedByCounselorId, staffId),
);

export async function loadThread(found: { row: Case; handle: string }, staffId: string, openId: string, locale: Locale) {
  const { row, handle } = found;
  const [opened] = await db.select({ id: counselorAccessLog.id }).from(counselorAccessLog).where(and(
    eq(counselorAccessLog.id, openId), eq(counselorAccessLog.counselorId, staffId),
    eq(counselorAccessLog.conversationId, row.id), eq(counselorAccessLog.action, "open"),
  )).limit(1);
  if (!opened) return null;
  const [messages, notes, reports] = await Promise.all([
    counselorVisibleMessages(row),
    db.select().from(counselorAccessLog).where(and(eq(counselorAccessLog.conversationId, row.id),
      sql`${counselorAccessLog.action} like ${notePrefix + "%"}`)).orderBy(desc(counselorAccessLog.createdAt)).limit(25),
    db.select({ id: referral.id, status: referral.status, org: organization }).from(referral)
      .innerJoin(organization, eq(organization.id, referral.recipientOrganizationId))
      .where(ownReport(row, staffId)).orderBy(desc(referral.createdAt)).limit(20),
  ]);
  if (!(await assignedCase(row.id, staffId))) return null;
  return {
    conversation: counselorView(row, handle),
    messages: messages.map(toChatMessage),
    notes: notes.map((note) => ({ id: note.id, text: note.action.slice(notePrefix.length), createdAt: note.createdAt.toISOString() })),
    reports: reports.map(({ id, status, org }) => ({ id, status, organization: orgSummary(org, locale) })),
  };
}

export async function markCase(row: Case, staffId: string, resolve: boolean) {
  const [changed] = await db.update(conversation).set({
    status: resolve ? "closed" : sql`case when ${conversation.status} = 'with_counselor' then 'waiting'::conversation_status else 'ai'::conversation_status end`,
    assignedCounselorId: null,
    sharedFields: sql`${conversation.sharedFields} || ${JSON.stringify({ _queuedAt: new Date().toISOString() })}::jsonb`,
  }).where(assigned(row.id, staffId)).returning({ id: conversation.id });
  return !!changed;
}

export async function sendCaseMessage(row: Case, staffId: string, body: string, checkIn = false) {
  if (!(checkIn ? row.duressAlertAt : sharedFieldsOf(row))) return false;
  const condition = checkIn ? isNotNull(conversation.duressAlertAt) : eq(conversation.status, "with_counselor");
  const result = await db.execute(sql`
    with owned as (
      update ${conversation} set last_activity_at = (clock_timestamp() at time zone 'UTC')
      where ${and(assigned(row.id, staffId), condition)} returning id
    )
    insert into message (conversation_id, sender, body)
    select id, 'counselor', ${body} from owned returning id`);
  return result.rows.length === 1;
}

export function saveHandoffNote(id: string, staffId: string, body: string) {
  return logCase(id, staffId, notePrefix + body);
}

export async function proposeReport(row: Case, staffId: string, organizationId: string) {
  if (!sharedFieldsOf(row)) return false;
  const result = await db.execute(sql`
    with owned as (
      select survivor_user_id from ${conversation}
      where ${and(assigned(row.id, staffId), eq(conversation.status, "with_counselor"))} for update
    )
    insert into ${referral} (id, kind, recipient_organization_id, survivor_user_id, proposed_by_counselor_id, status, expires_at)
    select ${crypto.randomUUID()}, 'report', org.id, owned.survivor_user_id, ${staffId}, 'proposed',
      (clock_timestamp() at time zone 'UTC') + interval '7 days'
    from owned join ${organization} org on org.id = ${organizationId} and org.verified
    where not exists (
      select 1 from ${referral} r where r.status = 'proposed' and r.kind = 'report' and r.expires_at > now()
        and r.recipient_organization_id = org.id and r.survivor_user_id = owned.survivor_user_id
    ) returning id`);
  return result.rows.length === 1;
}

export async function openReportPreview(row: Case, staffId: string, reportId: string, locale: Locale) {
  const [report] = await db.select({ id: referral.id, status: referral.status, org: organization }).from(referral)
    .innerJoin(organization, eq(organization.id, referral.recipientOrganizationId))
    .where(and(ownReport(row, staffId), eq(referral.id, reportId))).limit(1);
  if (!report || !(await assignedCase(row.id, staffId))) return null;
  await db.insert(providerAccessLog).values({ providerId: staffId, referralId: report.id, action: "counselor_open" });
  return { id: report.id, status: report.status, organization: orgSummary(report.org, locale) };
}
