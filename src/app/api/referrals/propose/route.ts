import { sql } from "drizzle-orm";
import { getStaffIdentity } from "@/app/(staff)/staff/_lib/session";
import { db } from "@/db";
import { conversation, referral, service } from "@/db/schema";
import { CreateReferralResponseSchema } from "@/lib/contracts";
import { allow } from "@/lib/rate-limit";
import { proposeReferralSchema } from "@/lib/referral/provider-contracts";
import { apiError, DAY_MS, privateHeaders } from "@/lib/referral/server";

export async function POST(request: Request) {
  try {
    const counselor = await getStaffIdentity(request.headers);
    if (counselor?.role !== "counselor") return apiError("unauthorized", 401);
    if (!(await allow("referral-propose", counselor.id, 10, "10 m"))) return apiError("rate_limited", 429);

    const parsed = proposeReferralSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return apiError("bad_request", 400);
    const { conversationId, serviceId } = parsed.data;
    const expiresAt = new Date(Date.now() + 7 * DAY_MS);
    const { rows } = await db.execute(sql`
      INSERT INTO ${referral} (id, service_id, survivor_user_id, proposed_by_counselor_id, status, expires_at)
      SELECT ${crypto.randomUUID()}, ${service.id}, ${conversation.survivorUserId}, ${counselor.id}, 'proposed', ${expiresAt.toISOString()}::timestamp
      FROM ${conversation} JOIN ${service} ON ${service.id} = ${serviceId}
      WHERE ${conversation.id} = ${conversationId}
        AND ${conversation.assignedCounselorId} = ${counselor.id}
        AND ${conversation.status} = 'with_counselor'
      FOR UPDATE OF "conversation"
      RETURNING id AS "referralId", status
    `);
    if (!rows[0]) return apiError("not_found", 404);
    return Response.json(CreateReferralResponseSchema.parse({ ...rows[0], expiresAt: expiresAt.toISOString() }),
      { status: 201, headers: privateHeaders });
  } catch {
    return apiError("server_error", 503);
  }
}
