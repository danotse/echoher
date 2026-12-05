"use server";

import { hashPassword } from "better-auth/crypto";
import { and, eq, isNotNull, isNull, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { account, user } from "@/db/schema";
import { auth } from "@/lib/auth";
import { allow, clientAddress } from "@/lib/rate-limit";
import { createPendingApplication, decideApplication } from "./applications";
import {
  staffApplicationSchema,
  staffDecisionSchema,
  staffLoginSchema,
  type StaffApplicationState,
  type StaffDecisionState,
  type StaffLoginState,
} from "./forms";
import { getStaffIdentity, isStaffRole, staffHome, type StaffRole } from "./session";

export async function signInStaff(_: StaffLoginState, form: FormData): Promise<StaffLoginState> {
  const credentials = staffLoginSchema.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!credentials.success) return { error: "invalid" };

  const requestHeaders = await headers();
  let role: StaffRole;
  try {
    if (!(await allow("staff-sign-in", clientAddress(requestHeaders), 20, "1 m"))) {
      return { error: "rateLimited" };
    }

    const [member] = await db.select({ role: user.role }).from(user)
      .innerJoin(account, and(eq(account.userId, user.id), eq(account.providerId, "credential"), isNotNull(account.password)))
      .where(and(
        eq(user.email, credentials.data.email),
        eq(user.isAnonymous, false),
        isNull(user.username),
        or(eq(user.banned, false), isNull(user.banned)),
      )).limit(1);
    if (!member || !isStaffRole(member.role)) {
      await hashPassword(credentials.data.password);
      return { error: "denied" };
    }
    role = member.role;
  } catch {
    return { error: "unavailable" };
  }

  try {
    const signInHeaders = new Headers(requestHeaders);
    // A survivor's anonymous session must never link to a staff account.
    signInHeaders.delete("cookie");
    await auth.api.signInEmail({
      headers: signInHeaders,
      body: { ...credentials.data, rememberMe: false },
    });
  } catch {
    return { error: "denied" };
  }

  redirect(staffHome[role]);
}

export async function applyForStaff(_: StaffApplicationState, form: FormData): Promise<StaffApplicationState> {
  const application = staffApplicationSchema.safeParse({
    email: form.get("email"),
    password: form.get("password"),
    fullName: form.get("fullName"),
    organization: form.get("organization"),
    languages: form.getAll("languages"),
    credentials: form.get("credentials"),
  });
  if (!application.success) return { error: "invalid" };

  try {
    if (!(await allow("staff-apply", clientAddress(await headers()), 5, "10 m"))) {
      return { error: "rateLimited" };
    }
    await createPendingApplication(application.data);
    return { submitted: true };
  } catch {
    return { error: "unavailable" };
  }
}

export async function reviewStaffApplication(_: StaffDecisionState, form: FormData): Promise<StaffDecisionState> {
  let changed: boolean;
  try {
    const admin = await getStaffIdentity();
    if (admin?.role !== "admin") return { error: "denied" };

    const decision = staffDecisionSchema.safeParse({
      applicationId: form.get("applicationId"),
      decision: form.get("decision"),
    });
    if (!decision.success) return { error: "invalid" };
    changed = await decideApplication(admin.id, decision.data);
  } catch {
    return { error: "unavailable" };
  }

  revalidatePath("/staff/admin");
  return changed ? {} : { error: "changed" };
}

export async function signOutStaff() {
  if (await getStaffIdentity()) await auth.api.signOut({ headers: await headers() });
  redirect("/staff/login");
}
