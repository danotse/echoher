import { and, asc, eq, gt, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { referral, referralMessage } from "@/db/schema";
import { survivorSession } from "@/lib/chat/server";
import {
  PollReferralMessagesQuerySchema,
  ReferralMessageSchema,
  SendReferralMessageRequestSchema,
  type PollReferralMessagesResponse,
  type ReferralMessage,
  type SendReferralMessageResponse,
} from "@/lib/contracts";
import { allow } from "@/lib/rate-limit";
import { apiError, ownReferral, privateHeaders } from "@/lib/referral/server";

// Her side of the messages with a provider about one referral. Providers reach her only here,
// never by phone unless she put it on the card. The provider side is owner B's console.

const toMessage = (row: typeof referralMessage.$inferSelect): ReferralMessage => ({
  id: row.id,
  sender: row.sender,
  body: row.body,
  createdAt: row.createdAt.toISOString(),
});

export async function GET(request: Request) {
  const session = await survivorSession(request.headers);
  if (!session) return apiError("unauthorized", 401);
  if (!(await allow("referral-poll", session.user.id, 60, "1 m"))) return apiError("rate_limited", 429);

  const query = PollReferralMessagesQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!query.success) return apiError("bad_request", 400);
  const row = await ownReferral(session.user.id, query.data.referralId);
  if (!row) return apiError("not_found", 404);

  const rows = await db
    .select()
    .from(referralMessage)
    .where(and(eq(referralMessage.referralId, row.id), gt(referralMessage.id, query.data.afterId)))
    .orderBy(asc(referralMessage.id))
    .limit(100);
  const body: PollReferralMessagesResponse = { messages: rows.map(toMessage) };
  return NextResponse.json(body, { headers: privateHeaders });
}

export async function POST(request: Request) {
  const session = await survivorSession(request.headers);
  if (!session) return apiError("unauthorized", 401);
  if (!(await allow("referral-message", session.user.id, 30, "10 m"))) return apiError("rate_limited", 429);

  const parsed = SendReferralMessageRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError("bad_request", 400);
  const row = await ownReferral(session.user.id, parsed.data.referralId);
  if (!row) return apiError("not_found", 404);
  // The row lock orders a send and a simultaneous withdrawal.
  const { rows } = await db.execute(sql`
    WITH active AS (
      SELECT id FROM ${referral} WHERE id = ${row.id}
        AND survivor_user_id = ${session.user.id}
        AND status IN ('sent', 'accepted', 'meeting_booked')
        AND expires_at > (clock_timestamp() AT TIME ZONE 'UTC')
      FOR UPDATE
    )
    INSERT INTO ${referralMessage} (referral_id, sender, body)
    SELECT id, 'survivor', ${parsed.data.body} FROM active
    RETURNING id, sender, body, to_char(created_at, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "createdAt"
  `);
  if (!rows[0]) return apiError("bad_request", 409);
  const body: SendReferralMessageResponse = { message: ReferralMessageSchema.parse(rows[0]) };
  return NextResponse.json(body, { status: 201, headers: privateHeaders });
}
