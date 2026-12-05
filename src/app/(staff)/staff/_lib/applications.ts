import "server-only";

import { hashPassword } from "better-auth/crypto";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import type { z } from "zod";
import { db } from "@/db";
import { account, counselorApplication, user } from "@/db/schema";
import type { staffApplicationSchema, staffDecisionSchema } from "./forms";
import { requireStaffRole } from "./session";

export async function createPendingApplication(input: z.infer<typeof staffApplicationSchema>) {
  const userId = crypto.randomUUID();
  const password = await hashPassword(input.password);
  try {
    // Neon HTTP submits the batch as a single transaction.
    await db.batch([
      db.insert(user).values({
        id: userId,
        email: input.email,
        name: input.fullName,
        isAnonymous: false,
        banned: true,
        role: "survivor",
      }),
      db.insert(account).values({
        id: crypto.randomUUID(),
        userId,
        accountId: userId,
        providerId: "credential",
        password,
      }),
      db.insert(counselorApplication).values({
        userId,
        fullName: input.fullName,
        organization: input.organization,
        languages: input.languages,
        credentials: input.credentials,
        status: "pending",
      }),
    ]);
  } catch (error) {
    const cause = error instanceof Error ? error.cause ?? error : error;
    // Preserve the existing account and avoid exposing whether an email is registered.
    if (typeof cause === "object" && cause && "code" in cause && cause.code === "23505") return;
    throw error;
  }
}

export async function loadAdminPanel() {
  const identity = await requireStaffRole("admin");
  const applications = await db.select({
    id: counselorApplication.id,
    fullName: counselorApplication.fullName,
    organization: counselorApplication.organization,
    languages: counselorApplication.languages,
    credentials: counselorApplication.credentials,
    createdAt: counselorApplication.createdAt,
    email: user.email,
  }).from(counselorApplication)
    .innerJoin(user, eq(counselorApplication.userId, user.id))
    .where(and(
      eq(counselorApplication.status, "pending"),
      eq(user.role, "survivor"),
      eq(user.banned, true),
      eq(user.isAnonymous, false),
      isNull(user.username),
    ))
    .orderBy(desc(counselorApplication.createdAt));
  return { identity, applications };
}

export async function decideApplication(adminId: string, input: z.infer<typeof staffDecisionSchema>) {
  const rejected = input.decision === "reject";
  const role = rejected ? "survivor" : input.decision;
  const nextStatus = rejected ? "rejected" : "approved";
  // Both updates happen in one statement. The pending condition prevents a second
  // reviewer from overwriting a completed decision.
  const result = await db.execute<{ id: string }>(sql`
    WITH reviewed AS (
      UPDATE ${counselorApplication} AS application
      SET status = ${nextStatus}::application_status, reviewed_by = ${adminId}, updated_at = now()
      FROM ${user} AS candidate
      WHERE application.id = ${input.applicationId}
        AND application.status = 'pending'
        AND candidate.id = application.user_id
        AND candidate.role = 'survivor'
        AND candidate.banned IS TRUE
        AND candidate.is_anonymous IS FALSE
        AND candidate.username IS NULL
        AND EXISTS (
          SELECT 1 FROM ${user} AS reviewer
          WHERE reviewer.id = ${adminId}
            AND reviewer.role = 'admin'
            AND reviewer.banned IS NOT TRUE
            AND reviewer.is_anonymous IS NOT TRUE
        )
      RETURNING application.user_id
    )
    UPDATE ${user} AS candidate
    SET role = ${role}::user_role,
        banned = ${rejected},
        ban_reason = NULL,
        ban_expires = NULL,
        updated_at = now()
    FROM reviewed
    WHERE candidate.id = reviewed.user_id
    RETURNING candidate.id
  `);
  return result.rows.length === 1;
}
