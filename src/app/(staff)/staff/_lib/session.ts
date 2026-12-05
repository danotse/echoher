import "server-only";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

export const staffHome = {
  admin: "/staff/admin",
  counselor: "/staff/counselor",
  provider: "/staff/provider",
} as const;

export type StaffRole = keyof typeof staffHome;

export function isStaffRole(role: unknown): role is StaffRole {
  return role === "admin" || role === "counselor" || role === "provider";
}

/**
 * Request headers with the cookie header rebuilt from Next's cookie store. After signInStaff()
 * sets the session cookie and redirects, Next renders the staff page in the same request:
 * headers() still holds the old cookies, but cookies() already has the new session. Without
 * this the page saw no session and sent staff back to the login form, so they had to enter
 * their password twice.
 */
async function currentHeaders(): Promise<Headers> {
  const merged = new Headers(await headers());
  const jar = (await cookies()).getAll();
  if (jar.length > 0) {
    merged.set("cookie", jar.map((c) => `${c.name}=${encodeURIComponent(c.value)}`).join("; "));
  }
  return merged;
}

export async function getStaffIdentity(requestHeaders?: Headers) {
  const session = await auth.api.getSession({
    headers: requestHeaders ?? await currentHeaders(),
    query: { disableCookieCache: true },
  });
  const member = session?.user;
  if (!member || member.isAnonymous || member.banned || member.username ||
      session.session.impersonatedBy || !isStaffRole(member.role)) return null;
  return { id: member.id, role: member.role, name: member.name };
}

export async function requireStaffRole(role: StaffRole) {
  const identity = await getStaffIdentity();
  if (!identity) redirect("/staff/login");
  if (identity.role !== role) redirect(staffHome[identity.role]);
  return identity;
}
