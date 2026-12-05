import "server-only";

import { headers } from "next/headers";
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

export async function getStaffIdentity(requestHeaders?: Headers) {
  const session = await auth.api.getSession({
    headers: requestHeaders ?? await headers(),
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
