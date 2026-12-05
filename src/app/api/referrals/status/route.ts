import { and, desc, eq, sql } from "drizzle-orm";
import { services } from "@/content";
import { journeyIdSchema } from "@/content/schema";
import { db } from "@/db";
import { referral, service } from "@/db/schema";
import { auth } from "@/lib/auth";
import { referralSnapshotSchema, type ReferralSnapshot } from "@/lib/referral-summary";

const privateHeaders = { "Cache-Control": "private, no-store" };
const byService = new Map(services.map((item) => [item.id, item.journey]));

export async function GET(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    const handle = session?.user.displayUsername ?? session?.user.username;
    if (!session || session.user.role !== "survivor" || !handle) {
      return new Response(null, { status: 401, headers: privateHeaders });
    }

    const now = new Date();
    const rows = await db.select({
      referralId: referral.id,
      status: referral.status,
      expiresAt: referral.expiresAt,
      serviceId: referral.serviceId,
      type: service.type,
    }).from(referral)
      .innerJoin(service, eq(referral.serviceId, service.id))
      .where(and(eq(referral.survivorUserId, session.user.id), eq(referral.kind, "referral")))
      .orderBy(desc(sql`${referral.expiresAt} > (clock_timestamp() AT TIME ZONE 'UTC')`),
        desc(referral.createdAt), desc(referral.id));

    const journeys: ReferralSnapshot["journeys"] = {};
    for (const row of rows) {
      const journey = (row.serviceId ? byService.get(row.serviceId) : undefined) ?? journeyIdSchema.safeParse(row.type).data;
      if (journey && !journeys[journey]) {
        journeys[journey] = { referralId: row.referralId, status: row.status, expiresAt: row.expiresAt.toISOString() };
      }
    }
    return Response.json(referralSnapshotSchema.parse({ handle, checkedAt: now.toISOString(), journeys }), {
      headers: privateHeaders,
    });
  } catch {
    return new Response(null, { status: 503, headers: privateHeaders });
  }
}
