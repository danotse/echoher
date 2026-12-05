import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { validateInitData } from "./init-data";

const TOKEN = "123456:TEST-token";

function sign(fields: Record<string, string>, token = TOKEN): string {
  const dataCheckString = Object.entries(fields)
    .map(([k, v]) => `${k}=${v}`)
    .sort()
    .join("\n");
  const secret = createHmac("sha256", "WebAppData").update(token).digest();
  const hash = createHmac("sha256", secret).update(dataCheckString).digest("hex");
  return new URLSearchParams({ ...fields, hash }).toString();
}

const now = 1_800_000_000;
const fields = { auth_date: String(now - 60), query_id: "AAH", user: JSON.stringify({ id: 42, first_name: "Test" }) };

describe("validateInitData", () => {
  it("accepts data signed with our bot token", () => {
    expect(validateInitData(sign(fields), TOKEN, now)).toEqual({ ok: true });
  });
  it("rejects data signed with another token", () => {
    expect(validateInitData(sign(fields, "999:other"), TOKEN, now)).toEqual({ ok: false, reason: "bad_hash" });
  });
  it("rejects tampered data", () => {
    const tampered = sign(fields).replace("Test", "Tset");
    expect(validateInitData(tampered, TOKEN, now).ok).toBe(false);
  });
  it("rejects old data and missing fields", () => {
    expect(validateInitData(sign({ ...fields, auth_date: String(now - 90_000) }), TOKEN, now)).toEqual({ ok: false, reason: "expired" });
    expect(validateInitData("auth_date=1", TOKEN, now)).toEqual({ ok: false, reason: "missing" });
    expect(validateInitData(sign(fields), undefined, now)).toEqual({ ok: false, reason: "no_token" });
  });
});
