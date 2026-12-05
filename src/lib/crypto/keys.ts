// On-device encryption (safety rule 2).
//
// PIN --PBKDF2(SHA-256)--> key-encryption key (KEK) --AES-GCM wrap--> data key (DEK).
// The DEK encrypts her vault, plan, savings, progress and settings. Changing the PIN
// only re-wraps the DEK, so owner B's stored data never needs re-encrypting.
// A correct PIN is proven by the DEK unwrapping (AES-GCM authenticates it).
import { fromBase64, randomBytes, toBase64 } from "./encoding";

export const PBKDF2_ITERATIONS = 310_000;

export type Sealed = { iv: string; data: string };

/** A PIN-protected record. `wrapped` holds either the wrapped DEK or a sealed marker. */
export type PinRecord = { salt: string; iterations: number; wrapped: Sealed };

async function deriveKek(pin: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, [
    "deriveKey",
  ]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["wrapKey", "unwrapKey", "encrypt", "decrypt"],
  );
}

/** A fresh data key. Extractable only so it can be wrapped once at setup. */
export function generateDataKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
}

export async function wrapDataKey(dataKey: CryptoKey, pin: string): Promise<PinRecord> {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const kek = await deriveKek(pin, salt, PBKDF2_ITERATIONS);
  const wrapped = await crypto.subtle.wrapKey("raw", dataKey, kek, { name: "AES-GCM", iv });
  return {
    salt: toBase64(salt),
    iterations: PBKDF2_ITERATIONS,
    wrapped: { iv: toBase64(iv), data: toBase64(wrapped) },
  };
}

/** The data key (extractable, so a PIN change can re-wrap it), or null for a wrong PIN. */
export async function unwrapDataKey(record: PinRecord, pin: string): Promise<CryptoKey | null> {
  const kek = await deriveKek(pin, fromBase64(record.salt), record.iterations);
  try {
    return await crypto.subtle.unwrapKey(
      "raw",
      fromBase64(record.wrapped.data),
      kek,
      { name: "AES-GCM", iv: fromBase64(record.wrapped.iv) },
      { name: "AES-GCM", length: 256 },
      true,
      ["encrypt", "decrypt"],
    );
  } catch {
    return null;
  }
}

const DURESS_MARKER = "ken";

/** The duress PIN protects nothing; it only needs to be recognisable. */
export async function sealDuressMarker(pin: string): Promise<PinRecord> {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const kek = await deriveKek(pin, salt, PBKDF2_ITERATIONS);
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, kek, new TextEncoder().encode(DURESS_MARKER));
  return { salt: toBase64(salt), iterations: PBKDF2_ITERATIONS, wrapped: { iv: toBase64(iv), data: toBase64(data) } };
}

export async function matchesDuress(record: PinRecord, pin: string): Promise<boolean> {
  const kek = await deriveKek(pin, fromBase64(record.salt), record.iterations);
  try {
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: fromBase64(record.wrapped.iv) },
      kek,
      fromBase64(record.wrapped.data),
    );
    return new TextDecoder().decode(plain) === DURESS_MARKER;
  } catch {
    return false;
  }
}

/** Same PBKDF2 cost as a real check, so a missing duress PIN takes the same time. */
export async function dummyDerive(pin: string): Promise<void> {
  await deriveKek(pin, randomBytes(16), PBKDF2_ITERATIONS);
}

export async function seal(key: CryptoKey, value: unknown): Promise<Sealed> {
  const iv = randomBytes(12);
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(JSON.stringify(value)),
  );
  return { iv: toBase64(iv), data: toBase64(data) };
}

export async function open<T>(key: CryptoKey, sealed: Sealed): Promise<T> {
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromBase64(sealed.iv) },
    key,
    fromBase64(sealed.data),
  );
  return JSON.parse(new TextDecoder().decode(plain)) as T;
}
