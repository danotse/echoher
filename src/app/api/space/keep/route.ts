import { eq } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";
import { auth } from "@/lib/auth";
import { forwardToAuth, withCookies } from "@/lib/auth-forward";
import { KeepSpaceRequestSchema } from "@/lib/contracts";
import { allow, clientAddress } from "@/lib/rate-limit";
import { spaceError, spaceOk } from "../respond";

// "Keep my space": registers her handle + recovery phrase with the username plugin.
// Better Auth links the new account to her anonymous session (lib/auth.ts moves her
// conversations and referrals over) and then removes the anonymous user.
// No email or phone is ever asked: the required email column gets a random .invalid address.
export async function POST(request: Request) {
  const parsed = KeepSpaceRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return spaceError("bad_request", 400);
  const { handle, phrase } = parsed.data;

  if (!(await allow("space-keep", clientAddress(request.headers), 5, "10 m"))) {
    return spaceError("rate_limited", 429);
  }

  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user.isAnonymous) return spaceError("not_anonymous", 409);

  const taken = await db.select({ id: user.id }).from(user).where(eq(user.username, handle)).limit(1);
  if (taken.length > 0) return spaceError("handle_taken", 409);

  const res = await forwardToAuth(request, "/sign-up/email", {
    email: `${crypto.randomUUID()}@anon.invalid`,
    password: phrase,
    name: "anon",
    username: handle,
    displayUsername: handle,
  });
  if (!res.ok) {
    const code = (res.json as { code?: string } | null)?.code;
    if (code?.includes("USERNAME")) return spaceError("handle_taken", 409);
    return spaceError(res.status === 429 ? "rate_limited" : "server_error", res.status === 429 ? 429 : 502);
  }
  return withCookies(spaceOk({ handle, kept: true }), res.setCookies);
}
