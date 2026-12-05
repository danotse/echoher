import { eq } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { user } from "@/db/schema";
import { auth } from "@/lib/auth";

// "Wipe everything now": deletes her user row. Conversations, messages, referrals, sessions
// and logs about her go with it (ON DELETE CASCADE). Staff accounts can never be wiped here.
export async function POST() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    // Nothing on the server for this phone.
    return NextResponse.json({ ok: true });
  }
  if (session.user.role !== "survivor") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  await db.delete(user).where(eq(user.id, session.user.id));
  const store = await cookies();
  for (const c of store.getAll()) {
    if (c.name.includes("better-auth")) {
      store.set(c.name, "", { maxAge: 0, path: "/", secure: c.name.startsWith("__Secure-") });
    }
  }
  return NextResponse.json({ ok: true });
}
