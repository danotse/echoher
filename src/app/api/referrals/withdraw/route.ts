import { and, eq, ne } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { referral } from "@/db/schema";
import { survivorSession } from "@/lib/chat/server";
import { WithdrawReferralRequestSchema, type UpdateReferralStatusResponse } from "@/lib/contracts";
import { allow } from "@/lib/rate-limit";
import { apiError, ownReferral, privateHeaders } from "@/lib/referral/server";

// "You can take it back at any time." Withdrawing also drops the encrypted card, so the code
// no longer opens anything.
export async function POST(request: Request) {
  const session = await survivorSession(request.headers);
  if (!session) return apiError("unauthorized", 401);
  if (!(await allow("referral-withdraw", session.user.id, 20, "10 m"))) return apiError("rate_limited", 429);

  const parsed = WithdrawReferralRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError("bad_request", 400);

  const row = await ownReferral(session.user.id, parsed.data.referralId);
  if (!row) return apiError("not_found", 404);
  if (row.status === "completed") return apiError("bad_request", 409);

  if (row.status !== "withdrawn") {
    await db
      .update(referral)
      .set({ status: "withdrawn", ciphertext: null, iv: null, salt: null, proposedSummary: null, updatedAt: new Date() })
      .where(and(eq(referral.id, row.id), ne(referral.status, "completed")));
  }
  const body: UpdateReferralStatusResponse = { referralId: row.id, status: "withdrawn" };
  return NextResponse.json(body, { headers: privateHeaders });
}
