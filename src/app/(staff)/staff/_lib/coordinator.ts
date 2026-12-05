import "server-only";
import { and, asc, eq, inArray, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { conversation, organization, referral, referralEvent, user } from "@/db/schema";
import { overdueMinutes } from "@/lib/report/server";

// Coordinator dashboard data: statuses and counts only, never report contents.

/** Reports still not opened OVERDUE_MINUTES after sending (computed on read; no cron). */
function overdueWhere() {
  const cutoff = new Date(Date.now() - overdueMinutes() * 60_000);
  return and(
    eq(referral.kind, "report"),
    eq(referral.status, "sent"),
    lt(referral.createdAt, cutoff),
    sql`not exists (select 1 from ${referralEvent} where ${referralEvent.referralId} = ${referral.id} and ${referralEvent.status} = 'opened')`,
  );
}

const minutesSince = (d: Date) => Math.round((Date.now() - d.getTime()) / 60_000);

export async function loadCoordinator() {
  const [orgs, counts, overdue] = await Promise.all([
    db.select().from(organization).orderBy(asc(organization.createdAt)),
    db
      .select({ organizationId: referral.recipientOrganizationId, kind: referral.kind, status: referral.status, count: sql<number>`count(*)::int` })
      .from(referral)
      .groupBy(referral.recipientOrganizationId, referral.kind, referral.status),
    db
      .select({ id: referral.id, organizationId: referral.recipientOrganizationId, createdAt: referral.createdAt })
      .from(referral)
      .where(overdueWhere())
      .orderBy(asc(referral.createdAt)),
  ]);
  return { orgs, counts, overdue: overdue.map((o) => ({ ...o, minutesWaiting: minutesSince(o.createdAt) })) };
}

/** Overdue reports from survivors whose conversation this counselor holds, so she can follow up. */
export async function overdueForCounselor(counselorId: string) {
  const mine = db
    .select({ id: conversation.survivorUserId })
    .from(conversation)
    .where(eq(conversation.assignedCounselorId, counselorId));
  const rows = await db
    .select({
      id: referral.id,
      createdAt: referral.createdAt,
      handle: user.displayUsername,
      organizationName: organization.name,
    })
    .from(referral)
    .innerJoin(user, eq(referral.survivorUserId, user.id))
    .innerJoin(organization, eq(referral.recipientOrganizationId, organization.id))
    .where(and(overdueWhere(), inArray(referral.survivorUserId, mine)))
    .orderBy(asc(referral.createdAt));
  return rows.map((r) => ({ ...r, minutesWaiting: minutesSince(r.createdAt) }));
}
