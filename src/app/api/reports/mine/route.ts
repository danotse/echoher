import { and, desc, eq, gt, inArray, ne, notInArray, or } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { organization, referral, referralMessage } from "@/db/schema";
import { checkFailsafe } from "@/lib/ai/failsafe";
import { stripIdentifiers } from "@/lib/ai/strip";
import { survivorSession } from "@/lib/chat/server";
import { isLocale } from "@/i18n/config";
import { MyReportActionSchema, type MyReport } from "@/lib/contracts";
import { allow } from "@/lib/rate-limit";
import { apiError, privateHeaders } from "@/lib/referral/server";
import { addEvent, messagesFor, orgSummary, timeline } from "@/lib/report/server";

// "My reports", her side: her Secure Reports with their timeline and messages.
// Only she can read these (session-bound); organizations never see her identity.

export async function GET(request: Request) {
  const session = await survivorSession(request.headers);
  if (!session) return apiError("unauthorized", 401);
  if (!(await allow("reports-mine", session.user.id, 120, "5 m"))) return apiError("rate_limited", 429);
  const value = new URL(request.url).searchParams.get("locale");
  const locale = isLocale(value) ? value : "am";

  const rows = await db
    .select({ report: referral, org: organization })
    .from(referral)
    .innerJoin(organization, eq(referral.recipientOrganizationId, organization.id))
    .where(and(eq(referral.survivorUserId, session.user.id), eq(referral.kind, "report"),
      or(ne(referral.status, "proposed"), gt(referral.expiresAt, new Date()))))
    .orderBy(desc(referral.createdAt))
    .limit(20);
  const ids = rows.map((r) => r.report.id);
  const [events, messages] = await Promise.all([timeline(ids, locale), messagesFor(ids)]);

  const reports: MyReport[] = rows.map(({ report, org }) => {
    const ev = events.get(report.id) ?? [];
    const ms = messages.get(report.id) ?? [];
    // Only the organization's changes light the badge, not her own actions.
    const orgEvent = Math.max(0, ...ev.filter((e) => !["sent", "withdrawn"].includes(e.status)).map((e) => e.id));
    const orgMessage = Math.max(0, ...ms.filter((m) => m.sender === "provider").map((m) => m.id));
    return {
      reportId: report.id,
      organization: orgSummary(org, locale),
      status: report.status,
      createdAt: report.createdAt.toISOString(),
      events: ev,
      messages: ms,
      changeMark: `${orgEvent}:${orgMessage}`,
    };
  });
  return NextResponse.json({ reports }, { headers: privateHeaders });
}

export async function POST(request: Request) {
  const session = await survivorSession(request.headers);
  if (!session) return apiError("unauthorized", 401);
  if (!(await allow("reports-mine-act", session.user.id, 30, "5 m"))) return apiError("rate_limited", 429);
  const parsed = MyReportActionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError("bad_request", 400);
  const action = parsed.data;

  const own = and(eq(referral.id, action.reportId), eq(referral.survivorUserId, session.user.id), eq(referral.kind, "report"));
  if (action.action === "withdraw") {
    // She can withdraw at any time: the sealed report is deleted, so the organization loses access.
    const [row] = await db
      .update(referral)
      .set({ status: "withdrawn", sealedPayload: null, updatedAt: new Date() })
      .where(and(own, notInArray(referral.status, ["withdrawn", "completed"])))
      .returning({ id: referral.id, org: referral.recipientOrganizationId });
    if (!row) return apiError("bad_request", 409);
    await addEvent(row.id, "withdrawn", "survivor", null);
    return NextResponse.json({ ok: true }, { headers: privateHeaders });
  }

  const [row] = await db
    .select({ id: referral.id })
    .from(referral)
    .where(and(own, inArray(referral.status, ["accepted", "in_progress", "meeting_booked"])))
    .limit(1);
  if (!row) return apiError("bad_request", 409);
  await db.insert(referralMessage).values({ referralId: row.id, sender: "survivor", body: stripIdentifiers(action.body) });
  // The fail-safe still runs here: her screen shows the crisis numbers on a hit.
  return NextResponse.json({ ok: true, crisis: checkFailsafe(action.body).hit }, { headers: privateHeaders });
}
