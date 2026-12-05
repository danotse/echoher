import { getStaffIdentity } from "@/app/(staff)/staff/_lib/session";
import { LookupReferralRequestSchema, LookupReferralResponseSchema } from "@/lib/contracts";
import { allow } from "@/lib/rate-limit";
import { openProviderCard } from "@/lib/referral/provider-server";
import { apiError, hashCode, privateHeaders } from "@/lib/referral/server";

export async function POST(request: Request) {
  try {
    const provider = await getStaffIdentity(request.headers);
    if (provider?.role !== "provider") return apiError("unauthorized", 401);
    if (!(await allow("referral-lookup", provider.id, 15, "5 m"))) return apiError("rate_limited", 429);
    const parsed = LookupReferralRequestSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return apiError("bad_request", 400);
    const codeHash = hashCode(parsed.data.code);
    if (!codeHash) return apiError("server_error", 503);

    const card = await openProviderCard(provider.id, codeHash);
    if (!card) return apiError("not_found", 404);
    return Response.json(LookupReferralResponseSchema.parse(card), { headers: privateHeaders });
  } catch {
    return apiError("server_error", 503);
  }
}
