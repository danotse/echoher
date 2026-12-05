import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

// Core of lib/report/seal.ts without the server-only guard, so db/seed.ts (run by tsx) can use it.
// App code imports ./seal instead.
// Secure Report contents are encrypted at rest with AES-256-GCM (REPORT_ENCRYPTION_KEY,
// 32 random bytes, base64). Stored as "v1.<iv>.<tag>.<ciphertext>" (base64url parts).
// The report id is bound as additional data, so a sealed payload can't be moved to another row.
// Honest limit (safety rule 11): the server holds this key, so the server can decrypt;
// it does so only when the recipient organization opens the report (logged).

const VERSION = "v1";

function key(): Buffer {
  const raw = process.env.REPORT_ENCRYPTION_KEY;
  const bytes = raw ? Buffer.from(raw, "base64") : Buffer.alloc(0);
  if (bytes.length !== 32) throw new Error("REPORT_ENCRYPTION_KEY must be 32 bytes, base64-encoded");
  return bytes;
}

export function sealReport(reportId: string, payload: unknown): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  cipher.setAAD(Buffer.from(reportId));
  const data = Buffer.concat([cipher.update(JSON.stringify(payload), "utf8"), cipher.final()]);
  return [VERSION, iv, cipher.getAuthTag(), data].map((p) => (typeof p === "string" ? p : p.toString("base64url"))).join(".");
}

export function openReport(reportId: string, sealed: string): unknown {
  const [version, iv, tag, data] = sealed.split(".");
  if (version !== VERSION || !iv || !tag || !data) throw new Error("Unknown sealed report format");
  const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"));
  decipher.setAAD(Buffer.from(reportId));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  const plain = Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]);
  return JSON.parse(plain.toString("utf8"));
}
