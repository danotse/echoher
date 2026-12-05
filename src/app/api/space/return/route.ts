import { forwardToAuth, withCookies } from "@/lib/auth-forward";
import { ReturnSpaceRequestSchema } from "@/lib/contracts";
import { allow, clientAddress } from "@/lib/rate-limit";
import { spaceError, spaceOk } from "../respond";

// "Come back with my phrase": signs in with handle + phrase. If this phone had an
// anonymous session, its chats move into the kept account (lib/auth.ts onLinkAccount).
export async function POST(request: Request) {
  const parsed = ReturnSpaceRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return spaceError("bad_request", 400);
  const { handle, phrase } = parsed.data;

  // Per name: stops guessing one person's phrase. Per address: stops spraying many names.
  const [perHandle, perAddress] = await Promise.all([
    allow("space-return-handle", handle, 5, "15 m"),
    allow("space-return-addr", clientAddress(request.headers), 20, "15 m"),
  ]);
  if (!perHandle || !perAddress) return spaceError("rate_limited", 429);

  const res = await forwardToAuth(request, "/sign-in/username", { username: handle, password: phrase });
  if (!res.ok) {
    if (res.status === 429) return spaceError("rate_limited", 429);
    return spaceError(res.status === 401 ? "no_match" : "server_error", res.status === 401 ? 401 : 502);
  }
  const role = (res.json as { user?: { role?: string } } | null)?.user?.role;
  if (role && role !== "survivor") return spaceError("no_match", 401);
  return withCookies(spaceOk({ handle, kept: true }), res.setCookies);
}
