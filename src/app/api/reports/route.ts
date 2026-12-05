import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { organization, referral } from "@/db/schema";
import { survivorSession } from "@/lib/chat/server";
import { CreateReportRequestSchema, type CreateReportResponse } from "@/lib/contracts";
import { allow } from "@/lib/rate-limit";
import { generateCode } from "@/lib/referral/crypto";
import { apiError, DAY_MS, hashCode, isUniqueViolation, privateHeaders } from "@/lib/referral/server";
import { addEvent, buildPayload } from "@/lib/report/server";
import { sealReport } from "@/lib/report/seal";

// Secure Report, her side: only the fields she switched on are sealed (AES-GCM at rest)
// and sent to the one organization she chose. Writes "sent" and "delivered" to her timeline.
export async function POST(request: Request) {
  const session = await survivorSession(request.headers);
  if (!session) return apiError("unauthorized", 401);
  if (!(await allow("report-create", session.user.id, 5, "10 m"))) return apiError("rate_limited", 429);

  const parsed = CreateReportRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError("bad_request", 400);
  const { organizationId, answers, shared, locale } = parsed.data;

  const [org] = await db
    .select({ id: organization.id })
    .from(organization)
    .where(and(eq(organization.id, organizationId), eq(organization.verified, true)))
    .limit(1);
  if (!org) return apiError("not_found", 404);

  const payload = buildPayload(answers, shared, locale);
  for (let attempt = 0; attempt < 3; attempt++) {
    const code = generateCode();
    const codeHash = hashCode(code);
    if (!codeHash) return apiError("server_error", 500);
    const id = crypto.randomUUID();
    try {
      await db.insert(referral).values({
        id,
        kind: "report",
        codeHash,
        recipientOrganizationId: org.id,
        sealedPayload: sealReport(id, payload),
        survivorUserId: session.user.id,
        status: "sent",
        expiresAt: new Date(Date.now() + 90 * DAY_MS),
      });
    } catch (error) {
      if (isUniqueViolation(error)) continue;
      throw error;
    }
    await addEvent(id, "sent", "survivor", null);
    // Delivered = stored in the organization's inbox (no email or SMS is ever sent).
    await addEvent(id, "delivered", "system", org.id);
    return NextResponse.json({ reportId: id, code } satisfies CreateReportResponse, { headers: privateHeaders });
  }
  return apiError("server_error", 500);
}
