import { createHash } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { and, eq, sql } from "drizzle-orm";
import { SharedFieldsSchema } from "../lib/contracts";
import { encryptCard, normalizeCode } from "../lib/referral/crypto";
import { db } from "./index";
import { account, counselorApplication, conversation, message, organization, referral, referralEvent, referralMessage, service, user } from "./schema";
import { sealReport } from "../lib/report/seal-core";
import { ReportPayloadSchema } from "../lib/contracts";
import { services as directoryServices } from "../content";

const required = (key: string): string => {
  const value = process.env[key]?.trim();
  if (!value) throw new Error(`Missing required environment variable ${key}`);
  return value;
};
const now = new Date();
const uid = { admin: "seed-admin-2026", counselor: "seed-counselor-2026", provider: "seed-provider-2026", survivor: "seed-buna-4821" };
const demoConversationId = "seed-demo-conversation";
const demoSummary = "Synthetic demo: asked about options after unwanted pressure at a school. No identifying details.";

async function upsertStaff(id: string, email: string, password: string, role: "admin" | "counselor" | "provider", displayName: string, organizationId: string | null = null) {
  const passwordHash = await hashPassword(password);
  await db.insert(user).values({ id, name: displayName, email: email.toLowerCase(), emailVerified: true, role, isAnonymous: false, organizationId })
    .onConflictDoUpdate({ target: user.id, set: { name: displayName, email: email.toLowerCase(), emailVerified: true, role, organizationId, updatedAt: now } });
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
  // Secure Report organizations (synthetic demo data). 7711 is a demo partner: no real link.
  const orgs = [
    { id: "org-ewla", type: "legal_aid" as const, isDemo: false, name: { en: "EWLA Legal Aid", am: "የኢትዮጵያ ሴቶች ጠበቆች ማህበር (EWLA)" } },
    { id: "org-one-stop", type: "one_stop_centre" as const, isDemo: false, name: { en: "One-Stop Centre (demo)", am: "የአንድ ማዕከል አገልግሎት (ማሳያ)" } },
    { id: "org-womens-affairs", type: "womens_affairs" as const, isDemo: false, name: { en: "Women's Affairs Office (demo)", am: "የሴቶች ጉዳይ ጽ/ቤት (ማሳያ)" } },
    { id: "org-7711", type: "hotline" as const, isDemo: true, name: { en: "7711 National GBV Helpline", am: "7711 ብሔራዊ የፆታዊ ጥቃት መስመር" } },
  ];
  for (const o of orgs) {
    await db.insert(organization).values({ ...o, verified: true })
      .onConflictDoUpdate({ target: organization.id, set: { name: o.name, type: o.type, isDemo: o.isDemo, verified: true } });
  }

  // One staff login per organization. EWLA uses SEED_PROVIDER_EMAIL / SEED_PROVIDER_PASSWORD.
  await upsertStaff(uid.provider, providerEmail, providerPassword, "provider", "EWLA demo staff", "org-ewla");
  await upsertStaff("seed-provider-onestop", "onestop@echoher.demo", providerPassword, "provider", "One-stop centre demo staff", "org-one-stop");
  await upsertStaff("seed-provider-womens-affairs", "womensaffairs@echoher.demo", providerPassword, "provider", "Women's affairs demo staff", "org-womens-affairs");
  await upsertStaff("seed-provider-7711", "hotline7711@echoher.demo", providerPassword, "provider", "7711 demo staff", "org-7711");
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

  const lastActivityAt = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const handoffAt = new Date(lastActivityAt.getTime() - 2 * 60 * 1000);
  const sharedFields = SharedFieldsSchema.parse({
    facts: ["Asked about support after unwanted pressure at school"],
    summary: true,
    transcript: false,
    sharedAt: handoffAt.toISOString(),
  });
  await db.insert(conversation).values({
    id: demoConversationId, survivorUserId: uid.survivor, assignedCounselorId: uid.counselor,
    riskLevel: "support", abuseTypes: ["workplace_school"], aiSummary: demoSummary,
    sharedFields: { ...sharedFields, _locale: "en" }, status: "with_counselor", createdAt: handoffAt, lastActivityAt,
  }).onConflictDoUpdate({
    target: conversation.id,
    // Upgrade only the legacy demo fixture. Leave any messages already on the server
    // before this reseed outside the counselor's transcript.
    set: { sharedFields: { ...sharedFields, sharedAt: now.toISOString() } },
    setWhere: and(
      eq(conversation.survivorUserId, uid.survivor),
      eq(conversation.assignedCounselorId, uid.counselor),
      eq(conversation.aiSummary, demoSummary),
      sql`${conversation.sharedFields} = ${JSON.stringify({ situation: "workplace_school" })}::jsonb`,
    ),
  });
  const priorMessages = await db.select({ id: message.id }).from(message).where(eq(message.conversationId, demoConversationId)).limit(1);
  if (!priorMessages.length) await db.insert(message).values([
    { conversationId: demoConversationId, sender: "survivor", body: "I would like to understand what support choices are available after someone at school made me uncomfortable.", createdAt: new Date(lastActivityAt.getTime() - 60 * 1000) },
    { conversationId: demoConversationId, sender: "counselor", body: "I can explain the options at your pace. You do not need to share your name, and you can pause whenever you want.", createdAt: lastActivityAt },
  ]);

  const queueFixtures = [
    { handle: "her-d0a1", riskLevel: "urgent", abuseType: "monitoring_control", locale: "am", duress: true },
    { handle: "her-d0a2", riskLevel: "support", abuseType: "harassment", locale: "en", duress: false },
  ] as const;
  for (const fixture of queueFixtures) {
    const id = `seed-${fixture.handle}`;
    await db.insert(user).values({
      id, name: "anon", email: `${fixture.handle}@anon.invalid`, emailVerified: true,
      displayUsername: fixture.handle, role: "survivor", isAnonymous: true,
    }).onConflictDoNothing();
    const queuedAt = new Date(now.getTime() - (fixture.duress ? 6 : 12) * 60_000);
    await db.insert(conversation).values({
      id: `${id}-case`, survivorUserId: id,
      riskLevel: fixture.riskLevel, abuseTypes: [fixture.abuseType],
      aiSummary: fixture.duress
        ? "የማሳያ ጉዳይ፦ ስልክ ስለሚቆጣጠር ሰው ድጋፍ ትፈልጋለች።"
        : "Synthetic demo: asked about support after unwanted comments at work.",
      duressAlertAt: fixture.duress ? queuedAt : null,
      status: "waiting", createdAt: queuedAt, lastActivityAt: queuedAt,
      sharedFields: { facts: [], summary: true, transcript: false, sharedAt: queuedAt.toISOString(), _locale: fixture.locale },
    }).onConflictDoNothing();
  }

  const code = "DEMO-4821";
  const serviceId = "demo-workplace-support";
  const card = await encryptCard({
    v: 1,
    serviceId,
    handle: "buna-4821",
    summary: "Synthetic demo: asked for help understanding options after unwanted pressure at school.",
    createdAt: now.toISOString(),
  }, code);
  const codeHash = createHash("sha256").update(`${normalizeCode(code)}:${pepper}`).digest("hex");
  const legacyHash = createHash("sha256").update(`${code}:${pepper}`).digest("hex");
  await db.insert(referral).values({
    id: "seed-demo-referral", codeHash, ...card,
    serviceId, survivorUserId: uid.survivor, proposedByCounselorId: uid.counselor,
    status: "sent", expiresAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
  }).onConflictDoUpdate({
    target: referral.id,
    set: { codeHash, ...card, updatedAt: now },
    setWhere: and(
      eq(referral.survivorUserId, uid.survivor),
      eq(referral.serviceId, serviceId),
      eq(referral.codeHash, legacyHash),
      eq(referral.status, "accepted"),
    ),
  });

  // Demo Secure Reports from the demo survivor, so the screens aren't empty.
  if (process.env.REPORT_ENCRYPTION_KEY) {
    const minutesAgo = (m: number) => new Date(now.getTime() - m * 60_000);
    const demoReports = [
      {
        id: "seed-demo-report-ewla", code: "DEMO-REPORT1", org: "org-ewla", status: "accepted" as const, at: minutesAgo(180),
        payload: { v: 1, locale: "en", wants: ["legal", "counseling"], abuseTypes: ["economic", "emotional"], when: "ongoing", who: "partner", region: "oromia", hasEvidence: true },
        events: [
          { status: "sent" as const, actorRole: "survivor" as const, organizationId: null, at: minutesAgo(180) },
          { status: "delivered" as const, actorRole: "system" as const, organizationId: "org-ewla", at: minutesAgo(180) },
          { status: "opened" as const, actorRole: "provider" as const, organizationId: "org-ewla", at: minutesAgo(150) },
          { status: "accepted" as const, actorRole: "provider" as const, organizationId: "org-ewla", at: minutesAgo(148) },
        ],
        message: "Synthetic demo: we received your report and can talk about legal options whenever you are ready.",
      },
      {
        // Not opened for 30 minutes: shows as overdue for the coordinator and her counselor.
        id: "seed-demo-report-7711", code: "DEMO-REPORT2", org: "org-7711", status: "sent" as const, at: minutesAgo(30),
        payload: { v: 1, locale: "en", wants: ["information"], when: "this_week", region: "addis_ababa" },
        events: [
          { status: "sent" as const, actorRole: "survivor" as const, organizationId: null, at: minutesAgo(30) },
          { status: "delivered" as const, actorRole: "system" as const, organizationId: "org-7711", at: minutesAgo(30) },
        ],
        message: null,
      },
    ];
    for (const r of demoReports) {
      const payload = ReportPayloadSchema.parse(r.payload);
      const inserted = await db.insert(referral).values({
        id: r.id, kind: "report", codeHash: createHash("sha256").update(`${normalizeCode(r.code)}:${pepper}`).digest("hex"),
        recipientOrganizationId: r.org, sealedPayload: sealReport(r.id, payload), survivorUserId: uid.survivor,
        status: r.status, expiresAt: new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000), createdAt: r.at,
      }).onConflictDoNothing().returning({ id: referral.id });
      if (!inserted.length) continue; // already seeded: keep its timeline as it is now
      await db.insert(referralEvent).values(r.events.map((e) => ({ referralId: r.id, ...e })));
      if (r.message) await db.insert(referralMessage).values({ referralId: r.id, sender: "provider", body: r.message, createdAt: minutesAgo(140) });
    }
  } else {
    console.warn("REPORT_ENCRYPTION_KEY is not set: skipped demo Secure Reports.");
  }

  console.info(`Seeded 4 organizations (7711 = demo partner), 4 provider logins, 2 demo reports (codes DEMO-REPORT1, DEMO-REPORT2). `);
  console.info(`Seeded ${directoryServices.length} synthetic services, 3 staff accounts, demo survivor buna-4821, 1 conversation (2 messages), 2 synthetic queue cases, and 1 demo referral (code ${code}).`);
}

main().catch((error: unknown) => {
  console.error("Seed failed:", error);
  process.exitCode = 1;
});
