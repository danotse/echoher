// Data model — CLAUDE.md §8. Owner A only; run `pnpm db:push` after changes and tell the team.
// Survivors never have personal data here: no names, phone numbers, emails, locations or device ids.
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());
const createdAt = () => timestamp("created_at").notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at")
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------

export const userRole = pgEnum("user_role", ["survivor", "counselor", "provider", "admin"]);
export const applicationStatus = pgEnum("application_status", ["pending", "approved", "rejected"]);
export const riskLevel = pgEnum("risk_level", ["urgent", "support", "info"]);
export const conversationStatus = pgEnum("conversation_status", [
  "ai",
  "waiting",
  "with_counselor",
  "closed",
]);
export const messageSender = pgEnum("message_sender", ["survivor", "ai", "counselor"]);
export const referralStatus = pgEnum("referral_status", [
  "proposed",
  "sent",
  "accepted",
  "in_progress",
  "meeting_booked",
  "completed",
  "declined",
  "withdrawn",
]);
export const referralSender = pgEnum("referral_sender", ["survivor", "provider"]);
// Secure Report (kind = "report") lives in the referral table next to service referrals.
export const referralKind = pgEnum("referral_kind", ["referral", "report"]);
export const organizationType = pgEnum("organization_type", [
  "counseling",
  "legal_aid",
  "one_stop_centre",
  "womens_affairs",
  "hotline",
]);
export const referralEventStatus = pgEnum("referral_event_status", [
  "sent",
  "delivered",
  "opened",
  "accepted",
  "declined",
  "in_progress",
  "meeting_booked",
  "completed",
  "withdrawn",
  "overdue",
]);
export const eventActorRole = pgEnum("event_actor_role", ["survivor", "provider", "counselor", "admin", "system"]);
export const storyStatus = pgEnum("story_status", ["pending", "published", "rejected"]);
export const commentAuthorRole = pgEnum("comment_author_role", ["community", "counselor"]);
export const commentStatus = pgEnum("comment_status", ["pending", "published", "rejected"]);

// ---------------------------------------------------------------------------
// Better Auth (core + anonymous, username, admin plugins)
// ---------------------------------------------------------------------------

export type LocalizedText = { am?: string; om?: string; en?: string };

// ---------------------------------------------------------------------------
// Organizations that receive reports and referrals (legal aid, one-stop centres, ...)
// ---------------------------------------------------------------------------

export const organization = pgTable("organization", {
  id: id(),
  name: jsonb("name").$type<LocalizedText>().notNull(),
  type: organizationType("type").notNull(),
  verified: boolean("verified").notNull().default(false),
  /** A demo partner (e.g. 7711 in the hackathon demo): shown with a "Demo" badge. */
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: createdAt(),
});

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  // Survivors: a neutral placeholder name and a random non-routable email set by the
  // anonymous plugin (see lib/auth.ts). Only staff have real emails.
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
  // anonymous plugin
  isAnonymous: boolean("is_anonymous").default(false),
  // username plugin: the generated handle, e.g. her-7c1a
  username: text("username").unique(),
  displayUsername: text("display_username"),
  // admin plugin
  role: userRole("role").notNull().default("survivor"),
  banned: boolean("banned").default(false),
  banReason: text("ban_reason"),
  banExpires: timestamp("ban_expires"),
  // Staff only: the organization a provider works for (counselors and admins may have none).
  organizationId: text("organization_id").references(() => organization.id, { onDelete: "set null" }),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    // Always stored as null (lib/auth.ts strips them): no device identifiers.
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    impersonatedBy: text("impersonated_by"),
  },
  (t) => [index("session_user_id_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("account_user_id_idx").on(t.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

// ---------------------------------------------------------------------------
// Staff
// ---------------------------------------------------------------------------

export const counselorApplication = pgTable("counselor_application", {
  id: id(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  fullName: text("full_name").notNull(),
  organization: text("organization").notNull(),
  languages: text("languages").array().notNull().default([]),
  credentials: text("credentials").notNull(),
  status: applicationStatus("status").notNull().default("pending"),
  reviewedBy: text("reviewed_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

// ---------------------------------------------------------------------------
// Conversations (AI listener + live counselor)
// ---------------------------------------------------------------------------

export const conversation = pgTable(
  "conversation",
  {
    id: id(),
    survivorUserId: text("survivor_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    assignedCounselorId: text("assigned_counselor_id").references(() => user.id, {
      onDelete: "set null",
    }),
    riskLevel: riskLevel("risk_level").notNull().default("info"),
    abuseTypes: text("abuse_types").array().notNull().default([]),
    aiSummary: text("ai_summary"),
    // What she consented to show the counselor (consent dial).
    sharedFields: jsonb("shared_fields").$type<Record<string, unknown>>().notNull().default({}),
    duressAlertAt: timestamp("duress_alert_at"),
    status: conversationStatus("status").notNull().default("ai"),
    lastActivityAt: timestamp("last_activity_at").notNull().defaultNow(),
    createdAt: createdAt(),
  },
  (t) => [
    index("conversation_survivor_idx").on(t.survivorUserId),
    index("conversation_queue_idx").on(t.status, t.riskLevel, t.lastActivityAt),
    index("conversation_counselor_idx").on(t.assignedCounselorId),
  ],
);

export const message = pgTable(
  "message",
  {
    // Sequential so clients can poll "messages after id".
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => conversation.id, { onDelete: "cascade" }),
    sender: messageSender("sender").notNull(),
    body: text("body").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("message_conversation_idx").on(t.conversationId, t.id)],
);

export const counselorAccessLog = pgTable(
  "counselor_access_log",
  {
    id: id(),
    counselorId: text("counselor_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => conversation.id, { onDelete: "cascade" }),
    action: text("action").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("counselor_access_log_conversation_idx").on(t.conversationId)],
);

// ---------------------------------------------------------------------------
// Directory + referrals
// ---------------------------------------------------------------------------


export const service = pgTable(
  "service",
  {
    id: id(),
    type: text("type").notNull(),
    region: text("region").notNull(),
    city: text("city").notNull(),
    name: jsonb("name").$type<LocalizedText>().notNull(),
    phone: text("phone"),
    hours: text("hours"),
    isFree: boolean("is_free").notNull().default(true),
    languages: text("languages").array().notNull().default([]),
    accessibility: text("accessibility"),
    verifiedAt: timestamp("verified_at"),
  },
  (t) => [index("service_city_type_idx").on(t.city, t.type)],
);

export const referral = pgTable(
  "referral",
  {
    id: id(),
    // sha256(`${code}:${REFERRAL_CODE_PEPPER}`); the code itself is never stored.
    // The four card columns are null only while a counselor's proposal waits for her approval.
    codeHash: text("code_hash"),
    // Card encrypted on her phone with a key derived from the code (lib/referral/crypto.ts).
    ciphertext: text("ciphertext"),
    iv: text("iv"),
    salt: text("salt"),
    // A counselor's suggested summary while status = proposed; nulled when she approves
    // (her approved card carries it, encrypted). Never holds her name or contact details.
    proposedSummary: text("proposed_summary"),
    // Service referrals point at a directory service; reports point at an organization.
    kind: referralKind("kind").notNull().default("referral"),
    serviceId: text("service_id").references(() => service.id),
    recipientOrganizationId: text("recipient_organization_id").references(() => organization.id),
    // Reports only: her answers, AES-GCM encrypted at rest with REPORT_ENCRYPTION_KEY
    // (lib/report/seal.ts). Nulled when she withdraws, so the organization loses access.
    sealedPayload: text("sealed_payload"),
    survivorUserId: text("survivor_user_id").references(() => user.id, { onDelete: "cascade" }),
    proposedByCounselorId: text("proposed_by_counselor_id").references(() => user.id, {
      onDelete: "set null",
    }),
    status: referralStatus("status").notNull().default("proposed"),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("referral_code_hash_idx").on(t.codeHash),
    index("referral_survivor_idx").on(t.survivorUserId),
    index("referral_recipient_idx").on(t.recipientOrganizationId, t.kind),
  ],
);

export const referralMessage = pgTable(
  "referral_message",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    referralId: text("referral_id")
      .notNull()
      .references(() => referral.id, { onDelete: "cascade" }),
    sender: referralSender("sender").notNull(),
    body: text("body").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("referral_message_referral_idx").on(t.referralId, t.id)],
);

export const providerAccessLog = pgTable(
  "provider_access_log",
  {
    id: id(),
    providerId: text("provider_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    referralId: text("referral_id")
      .notNull()
      .references(() => referral.id, { onDelete: "cascade" }),
    action: text("action").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("provider_access_log_referral_idx").on(t.referralId)],
);

// ---------------------------------------------------------------------------
// Community — zero identity. No user id on stories, ever.
// ---------------------------------------------------------------------------

export const story = pgTable(
  "story",
  {
    id: id(),
    bodyClean: text("body_clean").notNull(),
    locale: text("locale").notNull(),
    status: storyStatus("status").notNull().default("pending"),
    publishAfter: timestamp("publish_after").notNull(),
    deleteTokenHash: text("delete_token_hash").notNull(),
    // Her choice on the share screen: "Let counselors reply".
    counselorReplies: boolean("counselor_replies").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [index("story_status_publish_idx").on(t.status, t.publishAfter)],
);

export const comment = pgTable(
  "comment",
  {
    id: id(),
    storyId: text("story_id")
      .notNull()
      .references(() => story.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    authorRole: commentAuthorRole("author_role").notNull().default("community"),
    // Only set for counselor replies; community comments carry no identity.
    counselorId: text("counselor_id").references(() => user.id, { onDelete: "set null" }),
    status: commentStatus("status").notNull().default("pending"),
    createdAt: createdAt(),
  },
  (t) => [index("comment_story_idx").on(t.storyId, t.createdAt)],
);

// ---------------------------------------------------------------------------
// Report / referral timeline she can see (sent → delivered → opened → ... → completed)
// ---------------------------------------------------------------------------

export const referralEvent = pgTable(
  "referral_event",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    referralId: text("referral_id")
      .notNull()
      .references(() => referral.id, { onDelete: "cascade" }),
    status: referralEventStatus("status").notNull(),
    at: timestamp("at").notNull().defaultNow(),
    actorRole: eventActorRole("actor_role").notNull(),
    organizationId: text("organization_id").references(() => organization.id, { onDelete: "set null" }),
    /** Short code only (e.g. a decline reason id). Never her words or identity. */
    note: text("note"),
    /** When declining: another organization the provider suggests to her. */
    suggestedOrganizationId: text("suggested_organization_id").references(() => organization.id, {
      onDelete: "set null",
    }),
  },
  (t) => [index("referral_event_referral_idx").on(t.referralId, t.id)],
);
