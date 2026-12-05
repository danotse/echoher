"use client";

import {
  CreateReferralResponseSchema,
  ListMyReferralsResponseSchema,
  PollReferralMessagesResponseSchema,
  SendReferralMessageResponseSchema,
  type CreateReferralResponse,
  type MyReferral,
  type ReferralCard,
  type ReferralMessage,
} from "@/lib/contracts";
import { encryptCard, generateCode } from "./crypto";

// Her side of referrals in the browser. Failures come back as `null`, never a raw error.

const TIMEOUT_MS = 15_000;
const json = { "content-type": "application/json" };

async function post(url: string, body: unknown): Promise<Response | null> {
  try {
    return await fetch(url, {
      method: "POST",
      credentials: "same-origin",
      headers: json,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    return null;
  }
}

export type SendResult = { ok: true; code: string; referral: CreateReferralResponse } | { ok: false };

/**
 * Encrypts the card with a fresh one-time code and sends only ciphertext.
 * `referralId` approves a counselor's proposal instead of creating a new referral.
 */
export async function sendCard(card: ReferralCard, referralId?: string): Promise<SendResult> {
  // Retry once with a new code on the (very unlikely) chance the code is already taken.
  for (let attempt = 0; attempt < 2; attempt++) {
    const code = generateCode();
    const sealed = await encryptCard(card, code);
    const res = referralId
      ? await post("/api/referrals/approve", { referralId, code, ...sealed })
      : await post("/api/referrals", { serviceId: card.serviceId, code, ...sealed, expiresInDays: 7 });
    if (!res) return { ok: false };
    if (res.status === 409 && !referralId) continue;
    if (!res.ok) return { ok: false };
    const parsed = CreateReferralResponseSchema.safeParse(await res.json().catch(() => null));
    return parsed.success ? { ok: true, code, referral: parsed.data } : { ok: false };
  }
  return { ok: false };
}

export async function listMine(signal?: AbortSignal): Promise<MyReferral[]> {
  const res = await fetch("/api/referrals/mine", { cache: "no-store", credentials: "same-origin", signal });
  if (!res.ok) throw new Error("referrals unavailable");
  return ListMyReferralsResponseSchema.parse(await res.json()).referrals;
}

export async function withdraw(referralId: string): Promise<boolean> {
  const res = await post("/api/referrals/withdraw", { referralId });
  return Boolean(res?.ok);
}

export async function pollMessages(referralId: string, afterId: number, signal?: AbortSignal): Promise<ReferralMessage[]> {
  const params = new URLSearchParams({ referralId, afterId: String(afterId) });
  const res = await fetch(`/api/referrals/messages?${params}`, { cache: "no-store", credentials: "same-origin", signal });
  if (!res.ok) throw new Error("messages unavailable");
  return PollReferralMessagesResponseSchema.parse(await res.json()).messages;
}

export async function sendMessage(referralId: string, body: string): Promise<ReferralMessage | null> {
  const res = await post("/api/referrals/messages", { referralId, body });
  if (!res?.ok) return null;
  const parsed = SendReferralMessageResponseSchema.safeParse(await res.json().catch(() => null));
  return parsed.success ? parsed.data.message : null;
}
