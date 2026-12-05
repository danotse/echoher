// Referral card encryption (CLAUDE.md §8, §12). The card is encrypted on her phone with a key
// derived from a one-time code; the server stores only ciphertext and a peppered hash of the
// code. The provider console decrypts with decryptCard() after she gives them the code.
import { fromBase64, randomBytes, toBase64 } from "@/lib/crypto/encoding";
import { ReferralCardSchema, type ReferralCard } from "@/lib/contracts";

export const REFERRAL_PBKDF2_ITERATIONS = 310_000;

// Crockford base32 without I, L, O, U: easy to read aloud and type.
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const CODE_GROUP = 5;

/** A one-time code like 7K3QF-2XW9M (50 bits). Shown to her once; never sent in clear. */
export function generateCode(): string {
  const bytes = randomBytes(CODE_GROUP * 2);
  const chars = Array.from(bytes, (b) => ALPHABET[b & 31]);
  return `${chars.slice(0, CODE_GROUP).join("")}-${chars.slice(CODE_GROUP).join("")}`;
}

/** Upper-case, trim, and map look-alike letters, so a code typed by a provider still matches. */
export function normalizeCode(input: string): string {
  return input
    .trim()
    .toUpperCase()
    .replace(/[IL]/g, "1")
    .replace(/O/g, "0")
    .replace(/[^0-9A-Z-]/g, "");
}

async function deriveKey(code: string, salt: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(normalizeCode(code)), "PBKDF2", false, [
    "deriveKey",
  ]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: REFERRAL_PBKDF2_ITERATIONS },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export type EncryptedCard = { ciphertext: string; iv: string; salt: string };

export async function encryptCard(card: ReferralCard, code: string): Promise<EncryptedCard> {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const key = await deriveKey(code, salt);
  const plain = new TextEncoder().encode(JSON.stringify(ReferralCardSchema.parse(card)));
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plain);
  return { ciphertext: toBase64(data), iv: toBase64(iv), salt: toBase64(salt) };
}

/** The card, or null if the code is wrong or the data was changed. */
export async function decryptCard(blob: EncryptedCard, code: string): Promise<ReferralCard | null> {
  try {
    const key = await deriveKey(code, fromBase64(blob.salt));
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromBase64(blob.iv) }, key, fromBase64(blob.ciphertext));
    const parsed = ReferralCardSchema.safeParse(JSON.parse(new TextDecoder().decode(plain)));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
