import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { providerAccessLog, referral, user } from "@/db/schema";
import { survivorSession } from "@/lib/chat/server";
import { allow } from "@/lib/rate-limit";
import { accessQuerySchema, type AccessPage } from "@/lib/referral/provider-contracts";
import { apiError, ownReferral, privateHeaders } from "@/lib/referral/server";

const PAGE_SIZE = 25;

export async function GET(request: Request) {
  try {
    const session = await survivorSession(request.headers);
    if (!session) return apiError("unauthorized", 401);
    if (!(await allow("referral-access-log", session.user.id, 60, "1 m"))) return apiError("rate_limited", 429);

    const parsed = accessQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!parsed.success) return apiError("bad_request", 400);
    const { referralId, cursor } = parsed.data;
    if (!await ownReferral(session.user.id, referralId)) return apiError("not_found", 404);

    const forReferral = and(eq(providerAccessLog.referralId, referralId), eq(providerAccessLog.action, "view"),
      sql`exists(select 1 from ${referral} where ${referral.id} = ${providerAccessLog.referralId}
        and ${referral.survivorUserId} = ${session.user.id})`);
    const [before] = cursor ? await db.select({ id: providerAccessLog.id })
      .from(providerAccessLog).where(and(forReferral, eq(providerAccessLog.id, cursor))) : [];
    if (cursor && !before) return apiError("not_found", 404);

    const rows = await db.select({
      id: providerAccessLog.id,
      provider: user.name,
      time: providerAccessLog.createdAt,
    }).from(providerAccessLog)
      .innerJoin(user, eq(user.id, providerAccessLog.providerId))
      .where(and(forReferral, before ? sql`
        (${providerAccessLog.createdAt}, ${providerAccessLog.id}) < (
          select created_at, id from ${providerAccessLog} where id = ${before.id}
        )
      ` : undefined))
      .orderBy(desc(providerAccessLog.createdAt), desc(providerAccessLog.id))
      .limit(PAGE_SIZE + 1);

    const page = rows.slice(0, PAGE_SIZE);
    const response: AccessPage = {
      views: page.map(({ id, provider, time }) => ({ id, provider, viewedAt: time.toISOString() })),
      cursor: rows.length > PAGE_SIZE ? page.at(-1)?.id ?? null : null,
    };
    return Response.json(response, { headers: privateHeaders });
  } catch {
    return apiError("server_error", 503);
  }
}
