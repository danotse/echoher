import { eq } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";
import { auth } from "@/lib/auth";
import { forwardToAuth, withCookies } from "@/lib/auth-forward";
import { StartSpaceRequestSchema } from "@/lib/contracts";
import { allow, clientAddress } from "@/lib/rate-limit";
import { spaceError, spaceOk } from "../respond";

// First entry: an anonymous Better Auth session carrying the handle she saw in Setup.
// The handle goes in displayUsername (what counselors see); `username` is only set
// when she keeps her space. Calling this again is a no-op.
export async function POST(request: Request) {
  const parsed = StartSpaceRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return spaceError("bad_request", 400);
  const { handle } = parsed.data;

  const session = await auth.api.getSession({ headers: request.headers });
  // A staff login in this browser (e.g. testing the consoles on the same phone) is not her
  // space: start a fresh anonymous survivor session instead, without the staff cookies, so
  // nothing links to the staff account. It replaces the staff login in this browser.
  const staffSession = session !== null && session.user.role !== "survivor";
  if (session && !staffSession) {
    if (!session.user.isAnonymous) {
      return spaceOk({ handle: session.user.username ?? handle, kept: true });
    }
    if (session.user.displayUsername !== handle) {
      await db.update(user).set({ displayUsername: handle }).where(eq(user.id, session.user.id));
    }
    return spaceOk({ handle, kept: false });
  }

  if (!(await allow("space-start", clientAddress(request.headers), 10, "1 m"))) {
    return spaceError("rate_limited", 429);
  }
  const res = await forwardToAuth(request, "/sign-in/anonymous", {}, { withoutCookies: staffSession });
  const userId = (res.json as { user?: { id?: string } } | null)?.user?.id;
  if (!res.ok || !userId) return spaceError("server_error", 502);
  await db.update(user).set({ displayUsername: handle }).where(eq(user.id, userId));
  return withCookies(spaceOk({ handle, kept: false }), res.setCookies);
}
