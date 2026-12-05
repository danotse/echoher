import { and, desc, eq, inArray, max, ne } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { organization, referral, referralMessage } from "@/db/schema";
import { getStaffIdentity } from "@/app/(staff)/staff/_lib/session";
import { isLocale, type Locale } from "@/i18n/config";
import { InboxActionSchema, type InboxItem, type OpenedReport } from "@/lib/contracts";
import { allow } from "@/lib/rate-limit";
import { apiError, privateHeaders } from "@/lib/referral/server";
import {
  addEvent,
  isOverdue,
  itemForOrganization,
  messagesFor,
  openedIds,
  openForProvider,
  orgSummary,
  providerOrganization,
  timeline,
  visibleInPartnerInbox,
} from "@/lib/report/server";

// Partner console inbox: a provider sees ONLY their own organization's reports and referrals.
// Role and organization are checked on the server, from the database, on every request.

type Status = typeof referral.$inferSelect.status;
type Target = Exclude<Status, "proposed" | "sent" | "withdrawn">;

const TRANSITIONS: Record<"accept" | "decline" | "in_progress" | "book" | "complete", { from: Status[]; to: Target }> = {
  accept: { from: ["sent"], to: "accepted" },
  decline: { from: ["sent", "accepted", "in_progress", "meeting_booked"], to: "declined" },
  in_progress: { from: ["accepted", "meeting_booked"], to: "in_progress" },
  // Simulated: no real calendar is contacted (SimulatedBadge on the button).
  book: { from: ["accepted", "in_progress"], to: "meeting_booked" },
  complete: { from: ["accepted", "in_progress", "meeting_booked"], to: "completed" },
};
const MESSAGING: Status[] = ["accepted", "in_progress", "meeting_booked"];

async function staffContext(request: Request) {
  const staff = await getStaffIdentity(request.headers);
  if (!staff || staff.role !== "provider") return null;
  const org = await providerOrganization(staff.id);
  return org ? { staff, org } : null;
}

function localeOf(request: Request): Locale {
  const value = new URL(request.url).searchParams.get("locale");
  return isLocale(value) ? value : "en";
}

export async function GET(request: Request) {
  const ctx = await staffContext(request);
  if (!ctx) return apiError("forbidden", 403);
  if (!(await allow("inbox-read", ctx.staff.id, 120, "5 m"))) return apiError("rate_limited", 429);

  const rows = await db
    .select()
    .from(referral)
    .where(and(eq(referral.recipientOrganizationId, ctx.org.id), visibleInPartnerInbox))
    .orderBy(desc(referral.createdAt))
    .limit(100);
  const ids = rows.map((r) => r.id);
  const opened = await openedIds(ids);
  const lastMessages = ids.length
    ? await db
        .select({ id: referralMessage.referralId, last: max(referralMessage.id) })
        .from(referralMessage)
        .where(and(inArray(referralMessage.referralId, ids), eq(referralMessage.sender, "survivor")))
        .groupBy(referralMessage.referralId)
    : [];
  const lastById = new Map(lastMessages.map((m) => [m.id, m.last]));
  const now = Date.now();

  const items: InboxItem[] = rows.map((r) => ({
    id: r.id,
    kind: r.kind,
    status: r.status,
    createdAt: r.createdAt.toISOString(),
    opened: opened.has(r.id),
    overdue: isOverdue(r, opened.has(r.id), now),
    lastSurvivorMessageId: lastById.get(r.id) ?? null,
  }));
  // Other verified organizations, for "decline and suggest another service".
  const others = await db
    .select()
    .from(organization)
    .where(and(eq(organization.verified, true), ne(organization.id, ctx.org.id)));
  const locale = localeOf(request);
  return NextResponse.json(
    { organization: orgSummary(ctx.org, locale), items, others: others.map((o) => orgSummary(o, locale)) },
    { headers: privateHeaders },
  );
}

export async function POST(request: Request) {
  const ctx = await staffContext(request);
  if (!ctx) return apiError("forbidden", 403);
  if (!(await allow("inbox-act", ctx.staff.id, 60, "5 m"))) return apiError("rate_limited", 429);
  const parsed = InboxActionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError("bad_request", 400);
  const action = parsed.data;
  const locale = localeOf(request);

  const row = await itemForOrganization(action.id, ctx.org.id);
  if (!row || row.status === "withdrawn") return apiError("not_found", 404);

  if (action.action === "open") {
    const payload = await openForProvider(row, ctx.staff.id, ctx.org.id);
    const [events, messages] = await Promise.all([timeline([row.id], locale), messagesFor([row.id])]);
    const body: OpenedReport = {
      id: row.id,
      kind: row.kind,
      status: row.status,
      createdAt: row.createdAt.toISOString(),
      payload,
      events: events.get(row.id) ?? [],
      messages: messages.get(row.id) ?? [],
    };
    return NextResponse.json(body, { headers: privateHeaders });
  }

  // Acting on an item requires that someone in the organization opened it (and was logged).
  if (!(await openedIds([row.id])).has(row.id)) return apiError("forbidden", 403);

  if (action.action === "message") {
    if (!MESSAGING.includes(row.status)) return apiError("bad_request", 409);
    await db.insert(referralMessage).values({ referralId: row.id, sender: "provider", body: action.body });
    return NextResponse.json({ ok: true }, { headers: privateHeaders });
  }

  const rule = TRANSITIONS[action.action];
  let suggestedOrganizationId: string | null = null;
  if (action.action === "decline" && action.suggestedOrganizationId) {
    const [suggested] = await db
      .select({ id: organization.id })
      .from(organization)
      .where(and(eq(organization.id, action.suggestedOrganizationId), eq(organization.verified, true), ne(organization.id, ctx.org.id)))
      .limit(1);
    suggestedOrganizationId = suggested?.id ?? null;
  }
  const [updated] = await db
    .update(referral)
    .set({
      status: rule.to,
      updatedAt: new Date(),
      // A declined report is no longer readable by this organization.
      ...(rule.to === "declined" ? { sealedPayload: null } : {}),
    })
    .where(and(eq(referral.id, row.id), eq(referral.recipientOrganizationId, ctx.org.id), inArray(referral.status, rule.from)))
    .returning({ id: referral.id, status: referral.status });
  if (!updated) return apiError("bad_request", 409);

  await addEvent(row.id, rule.to, "provider", ctx.org.id, {
    note: action.action === "decline" ? action.reason : null,
    suggestedOrganizationId,
  });
  return NextResponse.json({ id: updated.id, status: updated.status }, { headers: privateHeaders });
}
