import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

// Validates Telegram Mini App initData (https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app).
// We only learn that the request really comes from our bot inside Telegram. The Telegram user
// object in initData is never read into anything we keep: no Telegram ID is stored or logged.

export const INIT_DATA_MAX_AGE_S = 24 * 60 * 60;

export type InitDataCheck = { ok: true } | { ok: false; reason: "missing" | "bad_hash" | "expired" | "no_token" };

export function validateInitData(initData: string, botToken: string | undefined, nowS = Math.floor(Date.now() / 1000)): InitDataCheck {
  if (!botToken) return { ok: false, reason: "no_token" };
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  const authDate = Number(params.get("auth_date"));
  if (!hash || !/^[0-9a-f]{64}$/.test(hash) || !Number.isFinite(authDate)) return { ok: false, reason: "missing" };

  params.delete("hash");
  const dataCheckString = [...params.entries()]
    .map(([k, v]) => `${k}=${v}`)
    .sort()
    .join("\n");
  const secret = createHmac("sha256", "WebAppData").update(botToken).digest();
  const expected = createHmac("sha256", secret).update(dataCheckString).digest();
  const given = Buffer.from(hash, "hex");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return { ok: false, reason: "bad_hash" };
  if (nowS - authDate > INIT_DATA_MAX_AGE_S || authDate - nowS > 60) return { ok: false, reason: "expired" };
  return { ok: true };
}

/** The secret Telegram sends back in X-Telegram-Bot-Api-Secret-Token, derived from the bot token. */
export function webhookSecret(botToken: string): string {
  return createHmac("sha256", "ken-webhook").update(botToken).digest("hex");
}
