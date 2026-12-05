// Shared request/response contracts for the API (CLAUDE.md §14). Validate every body with these.
// Nothing here carries a survivor's name, phone, email, location or device id.
import { z } from "zod";
import { locales } from "@/i18n/config";

// ---------------------------------------------------------------------------
// Shared enums
// ---------------------------------------------------------------------------

export const LocaleSchema = z.enum(locales);

export const RiskLevelSchema = z.enum(["urgent", "support", "info"]);
export type RiskLevel = z.infer<typeof RiskLevelSchema>;

export const ConversationStatusSchema = z.enum(["ai", "waiting", "with_counselor", "closed"]);
export type ConversationStatus = z.infer<typeof ConversationStatusSchema>;

export const MessageSenderSchema = z.enum(["survivor", "ai", "counselor"]);
export type MessageSender = z.infer<typeof MessageSenderSchema>;

/** Content tags (CLAUDE.md §10): who hurt her / where it happened. */
export const SituationSchema = z.enum([
  "partner",
  "family",
  "trusted_person",
  "workplace_school",
  "domestic_work_trafficking",
  "stranger_public",
  "online",
  "marriage_practices",
  "conflict",
]);
export type Situation = z.infer<typeof SituationSchema>;

export const AbuseTypeSchema = z.enum([
  "physical",
  "sexual",
  "emotional",
  "economic",
  "monitoring_control",
  "harassment",
  "online",
  "forced_marriage",
  "fgm",
  "exploitation_trafficking",
  "other",
]);
export type AbuseType = z.infer<typeof AbuseTypeSchema>;

const Id = z.string().min(1).max(64);
const MessageBody = z.string().trim().min(1).max(4000);

// ---------------------------------------------------------------------------
// Chat (AI listener + live counselor, polling)
// ---------------------------------------------------------------------------

export const ChatMessageSchema = z.object({
  id: z.number().int().positive(),
  sender: MessageSenderSchema,
  body: z.string(),
  createdAt: z.iso.datetime(),
});
export type ChatMessage = z.infer<typeof ChatMessageSchema>;

export const CreateConversationRequestSchema = z.object({
  locale: LocaleSchema,
});
export type CreateConversationRequest = z.infer<typeof CreateConversationRequestSchema>;

export const CreateConversationResponseSchema = z.object({
  conversationId: Id,
  status: ConversationStatusSchema,
});
export type CreateConversationResponse = z.infer<typeof CreateConversationResponseSchema>;

export const SendMessageRequestSchema = z.object({
  conversationId: Id,
  body: MessageBody,
});
export type SendMessageRequest = z.infer<typeof SendMessageRequestSchema>;

export const SendMessageResponseSchema = z.object({
  message: ChatMessageSchema,
  /** True when the deterministic fail-safe fired: show the crisis card now. */
  crisis: z.boolean(),
});
export type SendMessageResponse = z.infer<typeof SendMessageResponseSchema>;

/** GET query: messages strictly after `afterId` (0 = from the start). */
export const PollMessagesQuerySchema = z.object({
  conversationId: Id,
  afterId: z.coerce.number().int().min(0).default(0),
});
export type PollMessagesQuery = z.infer<typeof PollMessagesQuerySchema>;

export const PollMessagesResponseSchema = z.object({
  messages: z.array(ChatMessageSchema),
  status: ConversationStatusSchema,
  /** Present once a counselor has claimed the conversation; no names. */
  counselorLabel: z.string().nullable(),
});
export type PollMessagesResponse = z.infer<typeof PollMessagesResponseSchema>;

/** What she consents to show the counselor at handoff (consent dial). */
export const SharedFieldsSchema = z.object({
  summary: z.boolean(),
  riskLevel: z.boolean(),
  abuseTypes: z.boolean(),
  transcript: z.boolean(),
});
export type SharedFields = z.infer<typeof SharedFieldsSchema>;

export const HandoffRequestSchema = z.object({
  conversationId: Id,
  sharedFields: SharedFieldsSchema,
});
export type HandoffRequest = z.infer<typeof HandoffRequestSchema>;

export const HandoffResponseSchema = z.object({
  status: z.literal("waiting"),
});
export type HandoffResponse = z.infer<typeof HandoffResponseSchema>;

// ---------------------------------------------------------------------------
// Triage (generateObject output; lib/ai/schemas.ts reuses this)
// ---------------------------------------------------------------------------

export const TriageResultSchema = z.object({
  riskLevel: RiskLevelSchema,
  abuseTypes: z.array(AbuseTypeSchema).max(6),
  /** Neutral, no names or places: "the person who hurt her", never an assumed husband. */
  summary: z.string().max(600),
  /** Must exist in the content index; unknown ids are dropped server-side. */
  suggestedContentIds: z.array(z.string().max(80)).max(5),
  needsHuman: z.boolean(),
});
export type TriageResult = z.infer<typeof TriageResultSchema>;

// ---------------------------------------------------------------------------
// Referrals
// ---------------------------------------------------------------------------

export const ReferralStatusSchema = z.enum([
  "proposed",
  "sent",
  "accepted",
  "meeting_booked",
  "completed",
  "declined",
  "withdrawn",
]);
export type ReferralStatus = z.infer<typeof ReferralStatusSchema>;

// TODO(decide): final code format with owner B (length/alphabet shown on the referral card).
const ReferralCode = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9-]{6,16}$/);
const Base64 = z.string().min(1).max(20_000).regex(/^[A-Za-z0-9+/=_-]+$/);

/** The card is encrypted on her phone; the server stores only ciphertext. */
export const CreateReferralRequestSchema = z.object({
  serviceId: Id,
  code: ReferralCode,
  ciphertext: Base64,
  iv: Base64,
  salt: Base64,
  expiresInDays: z.number().int().min(1).max(90).default(30),
});
export type CreateReferralRequest = z.infer<typeof CreateReferralRequestSchema>;

export const CreateReferralResponseSchema = z.object({
  referralId: Id,
  status: ReferralStatusSchema,
  expiresAt: z.iso.datetime(),
});
export type CreateReferralResponse = z.infer<typeof CreateReferralResponseSchema>;

export const LookupReferralRequestSchema = z.object({
  code: ReferralCode,
});
export type LookupReferralRequest = z.infer<typeof LookupReferralRequestSchema>;

export const LookupReferralResponseSchema = z.object({
  referralId: Id,
  serviceId: Id,
  status: ReferralStatusSchema,
  ciphertext: Base64,
  iv: Base64,
  salt: Base64,
  expiresAt: z.iso.datetime(),
});
export type LookupReferralResponse = z.infer<typeof LookupReferralResponseSchema>;

/** Providers move a referral forward; she can approve (sent) or withdraw at any time. */
export const ProviderReferralStatusSchema = z.enum([
  "accepted",
  "meeting_booked",
  "completed",
  "declined",
]);
export const SurvivorReferralStatusSchema = z.enum(["sent", "withdrawn"]);

export const UpdateReferralStatusRequestSchema = z.object({
  referralId: Id,
  status: z.union([ProviderReferralStatusSchema, SurvivorReferralStatusSchema]),
});
export type UpdateReferralStatusRequest = z.infer<typeof UpdateReferralStatusRequestSchema>;

export const UpdateReferralStatusResponseSchema = z.object({
  referralId: Id,
  status: ReferralStatusSchema,
});
export type UpdateReferralStatusResponse = z.infer<typeof UpdateReferralStatusResponseSchema>;

// ---------------------------------------------------------------------------
// Community stories — zero identity
// ---------------------------------------------------------------------------

export const CreateStoryRequestSchema = z.object({
  /** The cleaned text she approved after AI de-identification. */
  body: z.string().trim().min(20).max(5000),
  locale: LocaleSchema,
  /** Optional delay so posting time can't be matched to her (hours). */
  delayHours: z.number().int().min(0).max(72).default(0),
});
export type CreateStoryRequest = z.infer<typeof CreateStoryRequestSchema>;

export const CreateStoryResponseSchema = z.object({
  storyId: Id,
  /** Shown to her once, kept only on her phone; lets her delete the story later. */
  deleteToken: z.string(),
  status: z.enum(["pending", "published", "rejected"]),
});
export type CreateStoryResponse = z.infer<typeof CreateStoryResponseSchema>;

export const ListStoriesQuerySchema = z.object({
  locale: LocaleSchema.optional(),
  cursor: z.string().max(64).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type ListStoriesQuery = z.infer<typeof ListStoriesQuerySchema>;

export const StorySummarySchema = z.object({
  id: Id,
  body: z.string(),
  locale: LocaleSchema,
  createdAt: z.iso.datetime(),
  commentCount: z.number().int().min(0),
});
export type StorySummary = z.infer<typeof StorySummarySchema>;

export const ListStoriesResponseSchema = z.object({
  stories: z.array(StorySummarySchema),
  nextCursor: z.string().nullable(),
});
export type ListStoriesResponse = z.infer<typeof ListStoriesResponseSchema>;

export const CreateCommentRequestSchema = z.object({
  storyId: Id,
  body: z.string().trim().min(1).max(1000),
});
export type CreateCommentRequest = z.infer<typeof CreateCommentRequestSchema>;

export const CommentSchema = z.object({
  id: Id,
  body: z.string(),
  /** "counselor" replies are labelled as such; community comments carry no identity. */
  authorRole: z.enum(["community", "counselor"]),
  createdAt: z.iso.datetime(),
});
export type Comment = z.infer<typeof CommentSchema>;

export const CreateCommentResponseSchema = z.object({
  /** Blocked comments are never stored as published; `reason` is shown to her. */
  result: z.enum(["published", "blocked"]),
  comment: CommentSchema.nullable(),
  reason: z.string().nullable(),
});
export type CreateCommentResponse = z.infer<typeof CreateCommentResponseSchema>;

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

export const ApiErrorSchema = z.object({
  error: z.enum(["bad_request", "unauthorized", "forbidden", "not_found", "rate_limited", "server_error"]),
  /** When true, the client shows the crisis card (AI failed, timed out, or fail-safe hit). */
  showCrisisCard: z.boolean().default(false),
});
export type ApiError = z.infer<typeof ApiErrorSchema>;

// ---------------------------------------------------------------------------
// Her space on the server (CLAUDE.md §7) — a handle and a phrase, never email or phone
// ---------------------------------------------------------------------------

export const HandleSchema = z.string().regex(/^her-[0-9a-f]{4}$/);

/** Exactly 4 words, already normalized by the client (lib/auth-phrase.ts). */
export const PhraseSchema = z
  .string()
  .max(200)
  .refine((v) => v.split(" ").filter(Boolean).length === 4 && v === v.trim(), "four words");

export const StartSpaceRequestSchema = z.object({ handle: HandleSchema });
export type StartSpaceRequest = z.infer<typeof StartSpaceRequestSchema>;

export const KeepSpaceRequestSchema = z.object({ handle: HandleSchema, phrase: PhraseSchema });
export type KeepSpaceRequest = z.infer<typeof KeepSpaceRequestSchema>;

export const ReturnSpaceRequestSchema = z.object({ handle: HandleSchema, phrase: PhraseSchema });
export type ReturnSpaceRequest = z.infer<typeof ReturnSpaceRequestSchema>;

export const SpaceResponseSchema = z.object({
  handle: z.string(),
  /** True once she has a recovery phrase ("Keep my space"). */
  kept: z.boolean(),
});
export type SpaceResponse = z.infer<typeof SpaceResponseSchema>;

export const SpaceErrorSchema = z.object({
  error: z.enum(["bad_request", "rate_limited", "handle_taken", "no_match", "not_anonymous", "server_error"]),
});
export type SpaceError = z.infer<typeof SpaceErrorSchema>;
