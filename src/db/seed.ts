import { createCipheriv, createHash, randomBytes } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { and, eq } from "drizzle-orm";
import { db } from "./index";
import { account, counselorApplication, conversation, message, referral, service, user } from "./schema";
import { services as directoryServices } from "../content";

const required = (key: string): string => {
  const value = process.env[key]?.trim();
  if (!value) throw new Error(`Missing required environment variable ${key}`);
  return value;
};
const now = new Date();
const uid = { admin: "seed-admin-2026", counselor: "seed-counselor-2026", provider: "seed-provider-2026", survivor: "seed-buna-4821" };

async function upsertStaff(id: string, email: string, password: string, role: "admin" | "counselor" | "provider", displayName: string) {
  const passwordHash = await hashPassword(password);
  await db.insert(user).values({ id, name: displayName, email: email.toLowerCase(), emailVerified: true, role, isAnonymous: false })
    .onConflictDoUpdate({ target: user.id, set: { name: displayName, email: email.toLowerCase(), emailVerified: true, role, updatedAt: now } });
  const existing = await db.select({ id: account.id }).from(account).where(and(eq(account.userId, id), eq(account.providerId, "credential"))).limit(1);
  if (existing[0]) await db.update(account).set({ accountId: id, password: passwordHash, updatedAt: now }).where(eq(account.id, existing[0].id));
  else await db.insert(account).values({ id: `${id}-credential`, accountId: id, providerId: "credential", userId: id, password: passwordHash });
}

async function main() {
  const adminEmail = required("SEED_ADMIN_EMAIL");
  const adminPassword = required("SEED_ADMIN_PASSWORD");
  const counselorEmail = required("SEED_COUNSELOR_EMAIL");
  const counselorPassword = required("SEED_COUNSELOR_PASSWORD");
  const providerEmail = required("SEED_PROVIDER_EMAIL");
  const providerPassword = required("SEED_PROVIDER_PASSWORD");
  const demoPhrase = required("SEED_DEMO_PHRASE");
  const pepper = required("REFERRAL_CODE_PEPPER");
  if (demoPhrase.length < 8) throw new Error("SEED_DEMO_PHRASE must be at least 8 characters");

  for (const item of directoryServices) {
    await db.insert(service).values({
      id: item.id, type: item.type, region: item.region, city: item.city, name: item.name,
      phone: item.phone, hours: item.hours, isFree: item.isFree, languages: item.languages,
      accessibility: item.accessibility, verifiedAt: item.verifiedAt ? new Date(item.verifiedAt) : null,
    }).onConflictDoUpdate({ target: service.id, set: {
      type: item.type, region: item.region, city: item.city, name: item.name, phone: item.phone,
      hours: item.hours, isFree: item.isFree, languages: item.languages, accessibility: item.accessibility,
      verifiedAt: item.verifiedAt ? new Date(item.verifiedAt) : null,
    } });
  }
  await upsertStaff(uid.admin, adminEmail, adminPassword, "admin", "Demo administrator");
  await upsertStaff(uid.counselor, counselorEmail, counselorPassword, "counselor", "Demo counselor");
  await upsertStaff(uid.provider, providerEmail, providerPassword, "provider", "Demo provider");
  await db.insert(counselorApplication).values({
    id: "seed-demo-counselor-application", userId: uid.counselor, fullName: "Demo counselor",
    organization: "Synthetic demo organization", languages: ["am", "om", "en"], credentials: "Synthetic demo credentials",
    status: "approved", reviewedBy: uid.admin,
  }).onConflictDoNothing();

  const recoveryHash = await hashPassword(demoPhrase);
  await db.insert(user).values({
    id: uid.survivor, name: "anon", email: "buna-4821@anon.invalid", emailVerified: true,
    username: "buna-4821", displayUsername: "buna-4821", role: "survivor", isAnonymous: true,
  }).onConflictDoUpdate({ target: user.id, set: { username: "buna-4821", displayUsername: "buna-4821", updatedAt: now } });
  const demoAccount = await db.select({ id: account.id }).from(account).where(and(eq(account.userId, uid.survivor), eq(account.providerId, "credential"))).limit(1);
  if (demoAccount[0]) await db.update(account).set({ password: recoveryHash, updatedAt: now }).where(eq(account.id, demoAccount[0].id));
  else await db.insert(account).values({ id: `${uid.survivor}-credential`, accountId: "buna-4821", providerId: "credential", userId: uid.survivor, password: recoveryHash });

  await db.insert(conversation).values({
    id: "seed-demo-conversation", survivorUserId: uid.survivor, assignedCounselorId: uid.counselor,
    riskLevel: "support", abuseTypes: ["workplace_school"], aiSummary: "Synthetic demo: asked about options after unwanted pressure at a school. No identifying details.",
    sharedFields: { situation: "workplace_school" }, status: "with_counselor", lastActivityAt: new Date(now.getTime() - 24 * 60 * 60 * 1000),
  }).onConflictDoNothing();
  const priorMessages = await db.select({ id: message.id }).from(message).where(eq(message.conversationId, "seed-demo-conversation")).limit(1);
  if (!priorMessages.length) await db.insert(message).values([
    { conversationId: "seed-demo-conversation", sender: "survivor", body: "I would like to understand what support choices are available after someone at school made me uncomfortable." },
    { conversationId: "seed-demo-conversation", sender: "counselor", body: "I can explain the options at your pace. You do not need to share your name, and you can pause whenever you want." },
  ]);

  const code = "DEMO-4821";
  const salt = randomBytes(16);
  const key = createHash("sha256").update(`${code}:${pepper}`).digest();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const card = Buffer.concat([cipher.update(JSON.stringify({ demo: true, serviceId: "demo-workplace-support", note: "Synthetic referral for walkthrough only." }), "utf8"), cipher.final(), cipher.getAuthTag()]);
  const codeHash = createHash("sha256").update(`${code}:${pepper}`).digest("hex");
  await db.insert(referral).values({
    id: "seed-demo-referral", codeHash, ciphertext: card.toString("base64"), iv: iv.toString("base64"), salt: salt.toString("base64"),
    serviceId: "demo-workplace-support", survivorUserId: uid.survivor, proposedByCounselorId: uid.counselor,
    status: "accepted", expiresAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
  }).onConflictDoUpdate({ target: referral.id, set: { codeHash, ciphertext: card.toString("base64"), iv: iv.toString("base64"), salt: salt.toString("base64"), status: "accepted", updatedAt: now } });

  console.info(`Seeded ${directoryServices.length} synthetic services, 3 staff accounts, demo survivor buna-4821, 1 conversation (2 messages), and 1 accepted demo referral (code ${code}).`);
}

main().catch((error: unknown) => {
  console.error("Seed failed:", error);
  process.exitCode = 1;
});
