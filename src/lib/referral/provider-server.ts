import "server-only";

import { and, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { providerAccessLog, referral, referralMessage } from "@/db/schema";
import { ReferralMessageSchema } from "@/lib/contracts";
import type { ProviderAction } from "./provider-contracts";

type State = typeof referral.$inferSelect.status;

const active = ["sent", "accepted", "meeting_booked", "completed"] as const;
const messaging = ["accepted", "meeting_booked"] as const;
const live = sql`${referral.expiresAt} > (clock_timestamp() AT TIME ZONE 'UTC')`;
const expiry = sql`to_char(${referral.expiresAt}, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`;

export async function openProviderCard(providerId: string, codeHash: string) {
  const guard = and(eq(referral.codeHash, codeHash), inArray(referral.status, active), live,
    isNotNull(referral.ciphertext), isNotNull(referral.iv), isNotNull(referral.salt));
  // Lock the referral so a concurrent withdrawal either wins before this lookup or
  // follows a logged view. Returning a card and writing its log are one operation.
  const result = await db.execute(sql`
    WITH card AS (
      SELECT ${referral.id} AS "referralId", ${referral.serviceId} AS "serviceId",
        ${referral.status} AS status, ${referral.ciphertext} AS ciphertext,
        ${referral.iv} AS iv, ${referral.salt} AS salt, ${expiry} AS "expiresAt"
      FROM ${referral}
      WHERE ${guard}
      FOR UPDATE
    ), viewed AS (
      INSERT INTO ${providerAccessLog} (id, provider_id, referral_id, action)
      SELECT ${crypto.randomUUID()}, ${providerId}, "referralId", 'view' FROM card
      RETURNING referral_id
    )
    SELECT card.* FROM card JOIN viewed ON viewed.referral_id = card."referralId"
  `);
  return result.rows[0];
}

function canAccess(providerId: string, referralId: string, codeHash: string, from: readonly State[]) {
  return and(
    eq(referral.id, referralId),
    eq(referral.codeHash, codeHash),
    inArray(referral.status, from),
    live,
    sql`exists (
      select 1 from ${providerAccessLog}
      where ${providerAccessLog.referralId} = ${referral.id}
        and ${providerAccessLog.providerId} = ${providerId} and ${providerAccessLog.action} = 'view'
    )`,
  );
}

export async function pollProviderCard(providerId: string, referralId: string, codeHash: string) {
  const guard = canAccess(providerId, referralId, codeHash, active);
  const result = await db.execute(sql`
    SELECT ${referral.id} AS "referralId", ${referral.status} AS status, ${expiry} AS "expiresAt",
      coalesce(history.messages, '[]'::json) AS messages
    FROM ${referral}
    LEFT JOIN LATERAL (
      SELECT json_agg(recent ORDER BY recent.id) AS messages
      FROM (
        SELECT ${referralMessage.id} AS id, ${referralMessage.sender} AS sender,
          ${referralMessage.body} AS body,
          to_char(${referralMessage.createdAt}, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "createdAt"
        FROM ${referralMessage}
        WHERE ${referralMessage.referralId} = ${referral.id}
        ORDER BY ${referralMessage.id} DESC LIMIT 100
      ) recent
    ) history ON true
    WHERE ${guard}
  `);
  return result.rows[0];
}

export async function sendProviderMessage(
  providerId: string, codeHash: string, input: Extract<ProviderAction, { action: "accept" | "message" }>,
) {
  const accepting = input.action === "accept";
  const guard = canAccess(providerId, input.referralId, codeHash, accepting ? ["sent"] : messaging);
  const available = accepting
    ? sql`UPDATE ${referral} SET status = 'accepted', updated_at = now() WHERE ${guard} RETURNING id`
    : sql`SELECT id FROM ${referral} WHERE ${guard} FOR UPDATE`;
  const result = await db.execute(sql`
    WITH available AS (${available})
    INSERT INTO ${referralMessage} (referral_id, sender, body)
    SELECT id, 'provider', ${input.body} FROM available
    RETURNING id, sender, body, to_char(created_at, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "createdAt"
  `);
  const message = result.rows[0];
  return message ? ReferralMessageSchema.parse(message) : undefined;
}

const transitions = {
  meeting_booked: ["accepted"],
  completed: messaging,
  declined: ["sent", ...messaging],
} satisfies Record<Extract<ProviderAction, { action: "status" }>["status"], readonly State[]>;

export async function updateProviderCard(
  providerId: string, codeHash: string, input: Extract<ProviderAction, { action: "status" }>,
) {
  const guard = canAccess(providerId, input.referralId, codeHash, transitions[input.status]);
  const [row] = await db.update(referral)
    .set({
      status: input.status,
      updatedAt: new Date(),
      ...(input.status === "declined" ? { ciphertext: null, iv: null, salt: null } : {}),
    })
    .where(guard)
    .returning({ referralId: referral.id, status: referral.status });
  return row;
}
