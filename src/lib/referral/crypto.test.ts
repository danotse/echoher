import { describe, expect, it } from "vitest";
import type { ReferralCard } from "@/lib/contracts";
import { decryptCard, encryptCard, generateCode, normalizeCode } from "./crypto";

const card: ReferralCard = {
  v: 1,
  serviceId: "demo-legal",
  handle: "her-7c1a",
  summary: "Threats increasing; economic control.",
  children: "Two children",
  area: "Adama",
  createdAt: "2026-12-05T10:00:00.000Z",
};

describe("referral card crypto", () => {
  it("makes codes the API accepts", () => {
    for (let i = 0; i < 50; i++) expect(generateCode()).toMatch(/^[0-9A-HJKMNP-TV-Z]{5}-[0-9A-HJKMNP-TV-Z]{5}$/);
  });

  it("round-trips only the fields she chose", async () => {
    const code = generateCode();
    const blob = await encryptCard(card, code);
    expect(blob.ciphertext).not.toContain("Adama");
    expect(await decryptCard(blob, code)).toEqual(card);
  });

  it("accepts the code typed in lower case with look-alike letters", async () => {
    const code = "10ABC-DEF01";
    const blob = await encryptCard(card, code);
    expect(await decryptCard(blob, " ioabc-def0l ")).toEqual(card);
    expect(normalizeCode("ioabc-def0l")).toBe(code);
  });

  it("fails closed on a wrong code", async () => {
    const blob = await encryptCard(card, generateCode());
    expect(await decryptCard(blob, generateCode())).toBeNull();
  });
});
