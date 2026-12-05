import { getStaffIdentity } from "@/app/(staff)/staff/_lib/session";
import { allow } from "@/lib/rate-limit";
import { providerActionSchema, providerSnapshotSchema } from "@/lib/referral/provider-contracts";
import { pollProviderCard, sendProviderMessage, updateProviderCard } from "@/lib/referral/provider-server";
import { apiError, hashCode, privateHeaders } from "@/lib/referral/server";

export async function POST(request: Request) {
  try {
    const provider = await getStaffIdentity(request.headers);
    if (provider?.role !== "provider") return apiError("unauthorized", 401);

    const parsed = providerActionSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return apiError("bad_request", 400);
    const input = parsed.data;
    const poll = input.action === "poll";
    if (!(await allow(poll ? "provider-poll" : "provider-write", provider.id, poll ? 80 : 20, "1 m"))) {
      return apiError("rate_limited", 429);
    }
    const codeHash = hashCode(input.code);
    if (!codeHash) return apiError("server_error", 503);

    switch (input.action) {
      case "poll": {
        const result = await pollProviderCard(provider.id, input.referralId, codeHash);
        if (!result) return apiError("not_found", 404);
        return Response.json(providerSnapshotSchema.parse(result), { headers: privateHeaders });
      }
      case "accept":
      case "message": {
        const message = await sendProviderMessage(provider.id, codeHash, input);
        if (!message) return apiError("bad_request", 409);
        return Response.json({ message }, { status: 201, headers: privateHeaders });
      }
      case "status": {
        const result = await updateProviderCard(provider.id, codeHash, input);
        if (!result) return apiError("bad_request", 409);
        return Response.json(result, { headers: privateHeaders });
      }
    }
  } catch {
    return apiError("server_error", 503);
  }
}
