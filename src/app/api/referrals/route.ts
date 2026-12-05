import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { referral, service } from "@/db/schema";
import { survivorSession } from "@/lib/chat/server";
import { CreateReferralRequestSchema, type CreateReferralResponse } from "@/lib/contracts";
import { allow } from "@/lib/rate-limit";
import { apiError, DAY_MS, hashCode, isUniqueViolation, privateHeaders } from "@/lib/referral/server";

// She sends a referral card she built and encrypted on her phone (consent card, safety rule 8).
// Stored: the service, a peppered hash of the code, and ciphertext. Never the code or any field.
export async function POST(request: Request) {
  const session = await survivorSession(request.headers);
  if (!session) return apiError("unauthorized", 401);
  if (!(await allow("referral-create", session.user.id, 5, "10 m"))) return apiError("rate_limited", 429);

  const parsed = CreateReferralRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError("bad_request", 400);
  const { serviceId, code, ciphertext, iv, salt, expiresInDays } = parsed.data;

  const codeHash = hashCode(code);
  if (!codeHash) return apiError("server_error", 503);

  const [known] = await db.select({ id: service.id }).from(service).where(eq(service.id, serviceId)).limit(1);
  if (!known) return apiError("not_found", 404);

  const expiresAt = new Date(Date.now() + expiresInDays * DAY_MS);
  try {
    const [row] = await db
      .insert(referral)
      .values({ codeHash, ciphertext, iv, salt, serviceId, survivorUserId: session.user.id, status: "sent", expiresAt })
      .returning({ id: referral.id, status: referral.status, expiresAt: referral.expiresAt });
    const body: CreateReferralResponse = { referralId: row.id, status: row.status, expiresAt: row.expiresAt.toISOString() };
    return NextResponse.json(body, { status: 201, headers: privateHeaders });
  } catch (error) {
    // A code collision is astronomically unlikely; her phone makes a new code and retries.
    if (isUniqueViolation(error)) return apiError("bad_request", 409);
    return apiError("server_error", 500);
  }
}
