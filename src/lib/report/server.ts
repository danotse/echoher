import "server-only";
import { and, asc, eq, inArray, isNotNull, ne, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { organization, providerAccessLog, referral, referralEvent, referralMessage, user } from "@/db/schema";
import type {
  DeclineReason,
  OrganizationSummary,
  ReferralEventStatus,
  ReportAnswers,
  ReportField,
  ReportPayload,
  TimelineEvent,
} from "@/lib/contracts";
import { DeclineReasonSchema, ReportPayloadSchema } from "@/lib/contracts";
import type { Locale } from "@/i18n/config";
import { openReport } from "./seal";

// Secure Report server helpers. Every staff route goes through providerOrganization() and
// itemForOrganization(), so a provider can only ever touch their own organization's inbox.
//
// NOTE(safety-conflict): the brief asked for optional name/phone fields and evidence from her
// vault. Safety rules 1, 2 and 12 forbid personal data and vault contents on the server, and
// this key lets the server decrypt. So reports carry no name, phone or vault contents: the
// organization reaches her through in-app messages, and her evidence goes only into the
// police report pack that stays on her phone.

type Org = typeof organization.$inferSelect;
type Row = typeof referral.$inferSelect;

export function overdueMinutes(): number {
  const n = Number(process.env.OVERDUE_MINUTES);
  return Number.isFinite(n) && n > 0 ? n : 10;
}

export function orgName(org: Pick<Org, "name">, locale: Locale): string {
  return org.name[locale] ?? org.name.am ?? org.name.en ?? "";
}

export function orgSummary(org: Org, locale: Locale): OrganizationSummary {
  return { id: org.id, name: orgName(org, locale), type: org.type, verified: org.verified, isDemo: org.isDemo };
}

/** Only the fields she switched on (plus what she wants), sealed later. */
export function buildPayload(answers: ReportAnswers, shared: readonly ReportField[], locale: Locale): ReportPayload {
  const on = new Set(shared);
  return ReportPayloadSchema.parse({
    v: 1,
    locale,
    wants: answers.wants,
    ...(on.has("abuseTypes") ? { abuseTypes: answers.abuseTypes } : {}),
    ...(on.has("when") && answers.when ? { when: answers.when } : {}),
    ...(on.has("who") && answers.who ? { who: answers.who } : {}),
    ...(on.has("region") && answers.region ? { region: answers.region } : {}),
    ...(on.has("dangerNow") ? { dangerNow: answers.dangerNow } : {}),
    ...(on.has("hasEvidence") ? { hasEvidence: answers.hasEvidence } : {}),
  });
}

export async function addEvent(
  referralId: string,
  status: ReferralEventStatus,
  actorRole: "survivor" | "provider" | "counselor" | "admin" | "system",
  organizationId: string | null,
  extra: { note?: string | null; suggestedOrganizationId?: string | null } = {},
) {
  await db.insert(referralEvent).values({
    referralId,
    status,
    actorRole,
    organizationId,
    note: extra.note ?? null,
    suggestedOrganizationId: extra.suggestedOrganizationId ?? null,
  });
}

/** Overdue: a report still not opened OVERDUE_MINUTES after it was sent (computed on read). */
export function isOverdue(row: Pick<Row, "status" | "createdAt">, opened: boolean, now = Date.now()): boolean {
  return row.status === "sent" && !opened && now - row.createdAt.getTime() > overdueMinutes() * 60_000;
}

export async function openedIds(ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const rows = await db
    .selectDistinct({ id: referralEvent.referralId })
    .from(referralEvent)
    .where(and(inArray(referralEvent.referralId, ids), eq(referralEvent.status, "opened")));
  return new Set(rows.map((r) => r.id));
}

export async function timeline(referralIds: string[], locale: Locale): Promise<Map<string, TimelineEvent[]>> {
  const out = new Map<string, TimelineEvent[]>();
  if (referralIds.length === 0) return out;
  const rows = await db.select().from(referralEvent).where(inArray(referralEvent.referralId, referralIds)).orderBy(asc(referralEvent.id));
  const orgIds = [...new Set(rows.flatMap((r) => [r.organizationId, r.suggestedOrganizationId]).filter((x): x is string => Boolean(x)))];
  const orgs = orgIds.length ? await db.select().from(organization).where(inArray(organization.id, orgIds)) : [];
  const byId = new Map(orgs.map((o) => [o.id, o]));
  for (const r of rows) {
    const org = r.organizationId ? byId.get(r.organizationId) : undefined;
    const suggested = r.suggestedOrganizationId ? byId.get(r.suggestedOrganizationId) : undefined;
    const list = out.get(r.referralId) ?? [];
    list.push({
      id: r.id,
      status: r.status,
      at: r.at.toISOString(),
      organizationName: org ? orgName(org, locale) : null,
      reason: DeclineReasonSchema.safeParse(r.note).data ?? null,
      suggestedOrganization: suggested ? orgSummary(suggested, locale) : null,
    });
    out.set(r.referralId, list);
  }
  return out;
}

export async function messagesFor(referralIds: string[]) {
  if (referralIds.length === 0) return new Map<string, { id: number; sender: "survivor" | "provider"; body: string; createdAt: string }[]>();
  const rows = await db.select().from(referralMessage).where(inArray(referralMessage.referralId, referralIds)).orderBy(asc(referralMessage.id));
  const out = new Map<string, { id: number; sender: "survivor" | "provider"; body: string; createdAt: string }[]>();
  for (const m of rows) {
    const list = out.get(m.referralId) ?? [];
    list.push({ id: m.id, sender: m.sender, body: m.body, createdAt: m.createdAt.toISOString() });
    out.set(m.referralId, list);
  }
  return out;
}

/** The provider's organization, checked on the server from the database (not the session). */
export async function providerOrganization(staffId: string) {
  const [row] = await db
    .select({ org: organization })
    .from(user)
    .innerJoin(organization, eq(user.organizationId, organization.id))
    .where(and(eq(user.id, staffId), eq(user.role, "provider")))
    .limit(1);
  return row?.org ?? null;
}

/** An inbox item, only if it belongs to this organization. */
// A report proposal has no code hash until she sends it, including if she withdraws it first.
export const visibleInPartnerInbox = and(
  ne(referral.status, "proposed"),
  or(ne(referral.kind, "report"), isNotNull(referral.codeHash)),
);

export async function itemForOrganization(id: string, organizationId: string) {
  const [row] = await db
    .select()
    .from(referral)
    .where(and(eq(referral.id, id), eq(referral.recipientOrganizationId, organizationId), visibleInPartnerInbox))
    .limit(1);
  return row ?? null;
}

/** Open = decrypt on the server + write an "opened" event AND an access-log entry. */
export async function openForProvider(row: Row, staffId: string, organizationId: string) {
  await db.insert(providerAccessLog).values({ providerId: staffId, referralId: row.id, action: "open" });
  await addEvent(row.id, "opened", "provider", organizationId);
  if (!row.sealedPayload) return null;
  const parsed = ReportPayloadSchema.safeParse(openReport(row.id, row.sealedPayload));
  return parsed.success ? parsed.data : null;
}

export function declineNote(reason: DeclineReason): string {
  return reason;
}

/** Status counts for the coordinator: never contents. */
export async function statusCounts() {
  const rows = await db
    .select({
      organizationId: referral.recipientOrganizationId,
      kind: referral.kind,
      status: referral.status,
      count: sql<number>`count(*)::int`,
    })
    .from(referral)
    .groupBy(referral.recipientOrganizationId, referral.kind, referral.status);
  return rows;
}
