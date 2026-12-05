import { asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { organization } from "@/db/schema";
import { isLocale } from "@/i18n/config";
import { orgSummary } from "@/lib/report/server";
import { allow, clientAddress } from "@/lib/rate-limit";
import { apiError, privateHeaders } from "@/lib/referral/server";

// Verified organizations she can send a Secure Report to.
export async function GET(request: Request) {
  if (!(await allow("report-orgs", clientAddress(request.headers), 60, "5 m"))) return apiError("rate_limited", 429);
  const locale = new URL(request.url).searchParams.get("locale");
  const rows = await db.select().from(organization).where(eq(organization.verified, true)).orderBy(asc(organization.createdAt));
  return NextResponse.json(
    { organizations: rows.map((o) => orgSummary(o, isLocale(locale) ? locale : "am")) },
    { headers: privateHeaders },
  );
}
