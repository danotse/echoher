import { and, eq, gt } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { referral } from "@/db/schema";
import { survivorSession } from "@/lib/chat/server";
import { ApproveReferralRequestSchema, type CreateReferralResponse } from "@/lib/contracts";
import { allow } from "@/lib/rate-limit";
import { apiError, DAY_MS, hashCode, isUniqueViolation, ownReferral, privateHeaders } from "@/lib/referral/server";

const EXPIRES_IN_DAYS = 7;

// A counselor can only propose; it becomes `sent` only when she approves her own card here.
export async function POST(request: Request) {
  const session = await survivorSession(request.headers);
  if (!session) return apiError("unauthorized", 401);
  if (!(await allow("referral-create", session.user.id, 5, "10 m"))) return apiError("rate_limited", 429);

  const parsed = ApproveReferralRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError("bad_request", 400);
  const { referralId, code, ciphertext, iv, salt } = parsed.data;

  const codeHash = hashCode(code);
  if (!codeHash) return apiError("server_error", 503);

  const row = await ownReferral(session.user.id, referralId);
  if (!row) return apiError("not_found", 404);
  if (row.status !== "proposed") return apiError("bad_request", 409);

  const expiresAt = new Date(Date.now() + EXPIRES_IN_DAYS * DAY_MS);
  try {
    const [updated] = await db
      .update(referral)
      .set({ codeHash, ciphertext, iv, salt, status: "sent", proposedSummary: null, expiresAt, updatedAt: new Date() })
      .where(and(eq(referral.id, row.id), eq(referral.survivorUserId, session.user.id),
        eq(referral.status, "proposed"), gt(referral.expiresAt, new Date())))
      .returning({ id: referral.id, status: referral.status, expiresAt: referral.expiresAt });
    if (!updated) return apiError("bad_request", 409);
    const body: CreateReferralResponse = {
      referralId: updated.id,
      status: updated.status,
      expiresAt: updated.expiresAt.toISOString(),
    };
    return NextResponse.json(body, { headers: privateHeaders });
  } catch (error) {
    if (isUniqueViolation(error)) return apiError("bad_request", 409);
    return apiError("server_error", 500);
  }
}
