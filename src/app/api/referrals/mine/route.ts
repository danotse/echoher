import { and, desc, eq, inArray, max, isNotNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { referral, referralMessage } from "@/db/schema";
import { survivorSession } from "@/lib/chat/server";
import type { ListMyReferralsResponse } from "@/lib/contracts";
import { allow } from "@/lib/rate-limit";
import { apiError, privateHeaders } from "@/lib/referral/server";

// Her referrals with their status (polled every 5 s from /kitchen/share).
export async function GET(request: Request) {
  const session = await survivorSession(request.headers);
  if (!session) return apiError("unauthorized", 401);
  if (!(await allow("referral-poll", session.user.id, 60, "1 m"))) return apiError("rate_limited", 429);

  const rows = await db
    .select({
      id: referral.id,
      serviceId: referral.serviceId,
      status: referral.status,
      expiresAt: referral.expiresAt,
      createdAt: referral.createdAt,
      proposedBy: referral.proposedByCounselorId,
      proposedSummary: referral.proposedSummary,
    })
    .from(referral)
    // Service referrals only; her Secure Reports are listed by /api/reports/mine.
    .where(and(eq(referral.survivorUserId, session.user.id), eq(referral.kind, "referral"), isNotNull(referral.serviceId)))
    .orderBy(desc(referral.createdAt))
    .limit(20);

  const ids = rows.map((r) => r.id);
  const latest = ids.length
    ? await db
        .select({ referralId: referralMessage.referralId, lastId: max(referralMessage.id) })
        .from(referralMessage)
        .where(and(inArray(referralMessage.referralId, ids), eq(referralMessage.sender, "provider")))
        .groupBy(referralMessage.referralId)
    : [];
  const lastById = new Map(latest.map((l) => [l.referralId, l.lastId]));

  const body: ListMyReferralsResponse = {
    referrals: rows.map((r) => ({
      referralId: r.id,
      serviceId: r.serviceId ?? "",
      status: r.status,
      expiresAt: r.expiresAt.toISOString(),
      createdAt: r.createdAt.toISOString(),
      proposedByCounselor: r.proposedBy !== null,
      proposedSummary: r.status === "proposed" ? r.proposedSummary : null,
      lastProviderMessageId: lastById.get(r.id) ?? null,
    })),
  };
  return NextResponse.json(body, { headers: privateHeaders });
}
