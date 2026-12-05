import { z } from "zod";
import { createTranslator } from "next-intl";
import { getStaffIdentity } from "@/app/(staff)/staff/_lib/session";
import { stripIdentifiers } from "@/lib/ai/strip";
import { isLocale } from "@/i18n/config";
import am from "@/messages/am/staff.json";
import en from "@/messages/en/staff.json";
import om from "@/messages/om/staff.json";
import { counselorActionSchema, counselorIdSchema } from "@/lib/counselor/contracts";
import {
  assignedCase, caseLocale, claimCase, loadQueue, loadThread, logCase, markCase,
  openReportPreview, proposeReport, saveHandoffNote, sendCaseMessage,
} from "@/lib/counselor/server";
import { allow } from "@/lib/rate-limit";
import { apiError, privateHeaders } from "@/lib/referral/server";

const requestLocale = (url: URL) => {
  const value = url.searchParams.get("locale");
  return isLocale(value) ? value : "en";
};
const success = (body: unknown) => Response.json(body, { headers: privateHeaders });
const staffMessages = { am, en, om };
const threadQuery = z.object({ conversationId: counselorIdSchema, openId: counselorIdSchema });

export async function GET(request: Request) {
  const staff = await getStaffIdentity(request.headers);
  if (staff?.role !== "counselor") return apiError("forbidden", 403);
  const url = new URL(request.url);
  const locale = requestLocale(url);
  if (!url.searchParams.has("conversationId")) return success(await loadQueue(staff.id, locale));
  const query = threadQuery.safeParse(Object.fromEntries(url.searchParams));
  if (!query.success) return apiError("bad_request", 400);
  const found = await assignedCase(query.data.conversationId, staff.id);
  if (!found) return apiError("not_found", 404);
  const data = await loadThread(found, staff.id, query.data.openId, locale);
  return data ? success(data) : apiError("forbidden", 403);
}

export async function POST(request: Request) {
  const staff = await getStaffIdentity(request.headers);
  if (staff?.role !== "counselor") return apiError("forbidden", 403);
  const parsed = counselorActionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError("bad_request", 400);
  const input = parsed.data;
  const { conversationId, action } = input;
  const sending = action === "message" || action === "checkIn";
  if (!(await allow(sending ? "counselor-send" : "counselor-action", staff.id, sending ? 30 : 60, "5 m"))) {
    return apiError("rate_limited", 429);
  }
  const conflict = () => apiError("bad_request", 409);
  if (action === "claim") return await claimCase(conversationId, staff.id) ? success({ ok: true }) : conflict();

  const found = await assignedCase(conversationId, staff.id);
  if (!found) return apiError("not_found", 404);
  const { row } = found;
  if (action === "open") {
    const openId = await logCase(row.id, staff.id, "open");
    return openId ? success({ openId }) : conflict();
  }
  if (action === "openReport") {
    const report = await openReportPreview(row, staff.id, input.reportId, requestLocale(new URL(request.url)));
    return report ? success(report) : apiError("not_found", 404);
  }
  let changed;
  if (action === "release" || action === "resolve") changed = await markCase(row, staff.id, action === "resolve");
  else if (action === "message") changed = await sendCaseMessage(row, staff.id, stripIdentifiers(input.body));
  else if (action === "note") changed = await saveHandoffNote(row.id, staff.id, stripIdentifiers(input.body));
  else if (action === "refer") changed = await proposeReport(row, staff.id, input.organizationId);
  else {
    const locale = caseLocale(row) ?? "am";
    const t = createTranslator({ locale, messages: staffMessages[locale].counselor.console });
    changed = await sendCaseMessage(row, staff.id, t("neutralMessage"), true);
  }
  return changed ? success({ ok: true }) : conflict();
}
