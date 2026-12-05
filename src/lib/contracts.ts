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
  /** Once a counselor has joined: the first letter of their name only (shown as "Counselor M."). */
  counselorInitial: z.string().max(2).nullable(),
});
export type PollMessagesResponse = z.infer<typeof PollMessagesResponseSchema>;

/** A short fact from triage she can choose to share, e.g. "threats increasing". */
export const KeyFactSchema = z.string().trim().min(1).max(60);

/**
 * What she chooses to show the counselor before a handoff (her explicit action, rules 7–8).
 * The counselor always sees her handle and the risk level (for the queue); everything
 * else only if chosen here. Apply it with counselorView() in lib/chat/server.ts.
 */
export const SharedChoicesSchema = z.object({
  /** The fact chips she kept selected. */
  facts: z.array(KeyFactSchema).max(6),
  /** Echo's short summary of the chat. */
  summary: z.boolean(),
  /** Her chat with Echo before the handoff. If false, the counselor sees only later messages. */
  transcript: z.boolean(),
});
export type SharedChoices = z.infer<typeof SharedChoicesSchema>;

/** Stored in conversation.sharedFields: her choices plus when she made them. */
export const SharedFieldsSchema = SharedChoicesSchema.extend({
  sharedAt: z.iso.datetime(),
});
export type SharedFields = z.infer<typeof SharedFieldsSchema>;

export const HandoffRequestSchema = z.object({
  /** Omitted when she asks for a person before writing anything (fail-safe screen). */
  conversationId: Id.optional(),
  shared: SharedChoicesSchema,
});
export type HandoffRequest = z.infer<typeof HandoffRequestSchema>;

export const HandoffResponseSchema = z.object({
  conversationId: Id,
  status: z.enum(["waiting", "with_counselor"]),
});
export type HandoffResponse = z.infer<typeof HandoffResponseSchema>;

// ---------------------------------------------------------------------------
// Triage (generateObject output; lib/ai/schemas.ts reuses this)
// ---------------------------------------------------------------------------

export const PerpetratorSchema = z.enum([
  "partner",
  "ex_partner",
  "family",
  "trusted_person",
  "employer",
  "colleague_or_teacher",
  "stranger",
  "online",
  "armed_actor",
  "community",
  "unknown",
]);
export type Perpetrator = z.infer<typeof PerpetratorSchema>;

export const TriageResultSchema = z.object({
  riskLevel: RiskLevelSchema,
  /** Short English tags for what raised the risk, e.g. "threat to kill", "weapon". */
  dangerSignals: z.array(z.string().max(60)).max(6),
  abuseTypes: z.array(AbuseTypeSchema).max(6),
  /** Who hurt her, in categories; never an assumed husband. */
  perpetrator: z.array(PerpetratorSchema).max(3),
  possiblyUnder18: z.boolean(),
  /** Neutral English summary for a counselor: no names or places; "the person who hurt her". */
  summary: z.string().max(600),
  /** Must exist in the content index; unknown ids are dropped server-side. */
  suggestedContentIds: z.array(z.string().max(80)).max(5),
  needsHuman: z.boolean(),
  /** 2–5 word facts in her language for the consent chips; no names, places or numbers. */
  keyFacts: z.array(z.string().max(60)).max(5),
});
export type TriageResult = z.infer<typeof TriageResultSchema>;

// ---------------------------------------------------------------------------
// Referrals
// ---------------------------------------------------------------------------

export const ReferralStatusSchema = z.enum([
  "proposed",
  "sent",
  "accepted",
  "in_progress",
  "meeting_booked",
  "completed",
  "declined",
  "withdrawn",
]);
export type ReferralStatus = z.infer<typeof ReferralStatusSchema>;

/** One-time code from lib/referral/crypto.ts generateCode(), e.g. 7K3QF-2XW9M. */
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
  /** The referral card says "Expires in 7 days". */
  expiresInDays: z.number().int().min(1).max(90).default(7),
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

/**
 * The plaintext card, built and encrypted only on her phone (never sent in clear).
 * Holds only the fields she switched on; her name is never a field.
 */
export const ReferralCardSchema = z.object({
  v: z.literal(1),
  serviceId: Id,
  /** Her generated handle, e.g. her-7c1a. */
  handle: z.string().max(32),
  summary: z.string().max(800).optional(),
  children: z.string().max(200).optional(),
  /** City only, never a kebele or GPS (safety rule 13). */
  area: z.string().max(80).optional(),
  phone: z.string().max(32).optional(),
  createdAt: z.iso.datetime(),
});
export type ReferralCard = z.infer<typeof ReferralCardSchema>;

/** She approves a referral her counselor proposed: her card replaces the proposal. */
export const ApproveReferralRequestSchema = z.object({
  referralId: Id,
  code: ReferralCode,
  ciphertext: Base64,
  iv: Base64,
  salt: Base64,
});
export type ApproveReferralRequest = z.infer<typeof ApproveReferralRequestSchema>;

export const WithdrawReferralRequestSchema = z.object({ referralId: Id });
export type WithdrawReferralRequest = z.infer<typeof WithdrawReferralRequestSchema>;

/** One of her referrals, as she sees it (GET /api/referrals/mine). */
export const MyReferralSchema = z.object({
  referralId: Id,
  serviceId: Id,
  status: ReferralStatusSchema,
  expiresAt: z.iso.datetime(),
  createdAt: z.iso.datetime(),
  proposedByCounselor: z.boolean(),
  /** The counselor's suggested summary, only while the referral is still `proposed`. */
  proposedSummary: z.string().nullable(),
  /** Id of the newest provider message, so her screen can mark new replies. */
  lastProviderMessageId: z.number().int().nullable(),
});
export type MyReferral = z.infer<typeof MyReferralSchema>;

export const ListMyReferralsResponseSchema = z.object({ referrals: z.array(MyReferralSchema) });
export type ListMyReferralsResponse = z.infer<typeof ListMyReferralsResponseSchema>;

export const ReferralMessageSchema = z.object({
  id: z.number().int().positive(),
  sender: z.enum(["survivor", "provider"]),
  body: z.string(),
  createdAt: z.iso.datetime(),
});
export type ReferralMessage = z.infer<typeof ReferralMessageSchema>;

/** GET query: messages strictly after `afterId` (0 = from the start). */
export const PollReferralMessagesQuerySchema = z.object({
  referralId: Id,
  afterId: z.coerce.number().int().min(0).default(0),
});
export type PollReferralMessagesQuery = z.infer<typeof PollReferralMessagesQuerySchema>;

export const PollReferralMessagesResponseSchema = z.object({ messages: z.array(ReferralMessageSchema) });
export type PollReferralMessagesResponse = z.infer<typeof PollReferralMessagesResponseSchema>;

export const SendReferralMessageRequestSchema = z.object({
  referralId: Id,
  body: z.string().trim().min(1).max(2000),
});
export type SendReferralMessageRequest = z.infer<typeof SendReferralMessageRequestSchema>;

export const SendReferralMessageResponseSchema = z.object({ message: ReferralMessageSchema });
export type SendReferralMessageResponse = z.infer<typeof SendReferralMessageResponseSchema>;

// ---------------------------------------------------------------------------
// Community stories — zero identity
// ---------------------------------------------------------------------------

export const CreateStoryRequestSchema = z.object({
  /** The cleaned text she approved after AI de-identification. */
  body: z.string().trim().min(20).max(5000),
  locale: LocaleSchema,
  /** "Let counselors reply". */
  counselorReplies: z.boolean(),
});
export type CreateStoryRequest = z.infer<typeof CreateStoryRequestSchema>;

export const CreateStoryResponseSchema = z.object({
  storyId: Id,
  /** Shown to her once, kept only on her phone; lets her delete the story later. */
  deleteToken: z.string(),
  status: z.enum(["pending", "published", "rejected"]),
});
export type CreateStoryResponse = z.infer<typeof CreateStoryResponseSchema>;

/**
 * A story as the community sees it. No author, no handle, no place smaller than a region
 * (none is stored at all). `sample` marks the synthetic stories shipped as content.
 */
export const StorySummarySchema = z.object({
  id: Id,
  title: z.string(),
  excerpt: z.string(),
  locale: LocaleSchema,
  readMinutes: z.number().int().min(1),
  commentCount: z.number().int().min(0),
  sample: z.boolean(),
  createdAt: z.iso.datetime(),
});
export type StorySummary = z.infer<typeof StorySummarySchema>;

export const ListStoriesResponseSchema = z.object({ stories: z.array(StorySummarySchema) });
export type ListStoriesResponse = z.infer<typeof ListStoriesResponseSchema>;

export const CommentSchema = z.object({
  id: Id,
  body: z.string(),
  /** "counselor" replies are labelled as such; community comments carry no identity. */
  authorRole: z.enum(["community", "counselor"]),
  /** Counselors only: first letter of their name ("Counselor M."). */
  counselorInitial: z.string().max(2).nullable(),
  createdAt: z.iso.datetime(),
});
export type Comment = z.infer<typeof CommentSchema>;

export const StoryDetailSchema = StorySummarySchema.extend({
  /** The text after the title sentence (the whole story if it has one sentence). */
  body: z.string(),
  counselorReplies: z.boolean(),
  comments: z.array(CommentSchema),
});
export type StoryDetail = z.infer<typeof StoryDetailSchema>;

export const CreateCommentRequestSchema = z.object({
  storyId: Id,
  body: z.string().trim().min(1).max(1000),
  locale: LocaleSchema,
});
export type CreateCommentRequest = z.infer<typeof CreateCommentRequestSchema>;

export const CreateCommentResponseSchema = z.object({
  /** Blocked comments are never stored; `reason` is shown to her. */
  result: z.enum(["published", "blocked"]),
  comment: CommentSchema.nullable(),
  reason: z.string().nullable(),
});
export type CreateCommentResponse = z.infer<typeof CreateCommentResponseSchema>;

/** Her own stories, proven only by the delete tokens on her phone (nothing links them to her). */
const OwnedStory = z.object({ storyId: Id, deleteToken: z.string().min(20).max(100) });
export const OwnStoriesRequestSchema = z.object({ stories: z.array(OwnedStory).max(20) });
export type OwnStoriesRequest = z.infer<typeof OwnStoriesRequestSchema>;

export const OwnStoriesResponseSchema = z.object({
  stories: z.array(
    z.object({
      storyId: Id,
      title: z.string(),
      /** in_review until publishAfter passes; gone if deleted or the token doesn't match. */
      status: z.enum(["in_review", "published", "rejected", "gone"]),
    }),
  ),
});
export type OwnStoriesResponse = z.infer<typeof OwnStoriesResponseSchema>;

export const DeleteStoryRequestSchema = OwnedStory;
export type DeleteStoryRequest = z.infer<typeof DeleteStoryRequestSchema>;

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

// ---------------------------------------------------------------------------
// AI listener and helpers (CLAUDE.md §9)
// ---------------------------------------------------------------------------

export const FailsafeReasonSchema = z.enum(["keyword", "ai_error", "not_safe"]);
export type FailsafeReason = z.infer<typeof FailsafeReasonSchema>;

export const ListenerRequestSchema = z.object({
  conversationId: Id.optional(),
  body: MessageBody,
  locale: LocaleSchema,
  /** Quick replies under the chat: "I'm safe for now" / "I'm not safe". */
  quick: z.enum(["safe", "not_safe"]).optional(),
});
export type ListenerRequest = z.infer<typeof ListenerRequestSchema>;

/** JSON answer instead of a text stream: fail-safe, or a person is already handling the chat. */
export const ListenerJsonResponseSchema = z.object({
  conversationId: Id,
  failsafe: FailsafeReasonSchema.nullable(),
  handoff: z.boolean(),
});
export type ListenerJsonResponse = z.infer<typeof ListenerJsonResponseSchema>;

/** Sent at the end of a text stream if the model fails part-way. */
export const STREAM_FAILSAFE_MARKER = "\u0000FAILSAFE";

export const TriageRequestSchema = z.object({ conversationId: Id });
export type TriageRequest = z.infer<typeof TriageRequestSchema>;

export const TriageResponseSchema = z.object({
  riskLevel: RiskLevelSchema,
  needsHuman: z.boolean(),
  suggestedContentIds: z.array(z.string()),
  keyFacts: z.array(KeyFactSchema),
});
export type TriageResponse = z.infer<typeof TriageResponseSchema>;

export const CleanStoryRequestSchema = z.object({ text: z.string().trim().min(20).max(5000), locale: LocaleSchema });
export type CleanStoryRequest = z.infer<typeof CleanStoryRequestSchema>;

export const ModerateRequestSchema = z.object({ text: z.string().trim().min(1).max(1000), locale: LocaleSchema });
export type ModerateRequest = z.infer<typeof ModerateRequestSchema>;

export const ConversationViewSchema = z.object({
  conversationId: Id.nullable(),
  status: ConversationStatusSchema.nullable(),
  riskLevel: RiskLevelSchema.nullable(),
  messages: z.array(ChatMessageSchema),
  /** Her own choices from the handoff, so her screen can show what was shared. */
  shared: SharedFieldsSchema.nullable(),
});
export type ConversationView = z.infer<typeof ConversationViewSchema>;

// ---------------------------------------------------------------------------
// Live counselor (her side: /api/chat/messages; counselor side: owner B)
// Both sides poll with PollMessagesQuery → PollMessagesResponse every 2 s and send with
// SendMessageRequest → SendMessageResponse.
// ---------------------------------------------------------------------------

/**
 * What a counselor may see about one conversation (safety rule 7). Build it only with
 * counselorView() in lib/chat/server.ts, which applies her SharedFields.
 */
export const CounselorConversationSchema = z.object({
  conversationId: Id,
  /** Her generated handle, e.g. her-7c1a. Never anything else about her. */
  handle: z.string(),
  riskLevel: RiskLevelSchema,
  /** Set when she opened the app with her duress PIN (silent alert). */
  duressAlertAt: z.iso.datetime().nullable(),
  status: ConversationStatusSchema,
  facts: z.array(KeyFactSchema),
  /** Echo's summary, only if she chose to share it. */
  summary: z.string().nullable(),
  /** Whether she shared her chat with Echo from before the handoff. */
  transcriptShared: z.boolean(),
  sharedAt: z.iso.datetime().nullable(),
  lastActivityAt: z.iso.datetime(),
});
export type CounselorConversation = z.infer<typeof CounselorConversationSchema>;

// ---------------------------------------------------------------------------
// Secure Report (kind = "report" in the referral table)
// No name, phone, address or vault contents: see NOTE(safety-conflict) in lib/report/server.ts.
// ---------------------------------------------------------------------------

export const ETHIOPIAN_REGIONS = [
  "addis_ababa", "afar", "amhara", "benishangul_gumuz", "central_ethiopia", "dire_dawa", "gambela",
  "harari", "oromia", "sidama", "somali", "south_ethiopia", "south_west_ethiopia", "tigray",
] as const;
export const RegionSchema = z.enum(ETHIOPIAN_REGIONS);

export const ReportWhenSchema = z.enum(["today", "this_week", "this_month", "longer_ago", "ongoing"]);
export const ReportWantSchema = z.enum(["information", "counseling", "legal", "medical", "police_help"]);
export const OrganizationTypeSchema = z.enum(["counseling", "legal_aid", "one_stop_centre", "womens_affairs", "hotline"]);

/** Everything the report form can hold. She chooses which fields the organization receives. */
export const ReportAnswersSchema = z.object({
  abuseTypes: z.array(AbuseTypeSchema).max(6),
  when: ReportWhenSchema.nullable(),
  who: PerpetratorSchema.nullable(),
  region: RegionSchema.nullable(),
  dangerNow: z.boolean(),
  wants: z.array(ReportWantSchema).min(1).max(5),
  /** Her own yes/no: she has evidence she can show in person. Vault contents never leave her phone. */
  hasEvidence: z.boolean(),
});
export type ReportAnswers = z.infer<typeof ReportAnswersSchema>;

export const REPORT_FIELDS = ["abuseTypes", "when", "who", "region", "dangerNow", "hasEvidence"] as const;
export const ReportFieldSchema = z.enum(REPORT_FIELDS);
export type ReportField = z.infer<typeof ReportFieldSchema>;

/** What is sealed and stored: only the fields she switched on, plus what she wants (always). */
export const ReportPayloadSchema = ReportAnswersSchema.partial().extend({
  v: z.literal(1),
  wants: z.array(ReportWantSchema).min(1).max(5),
  locale: LocaleSchema,
});
export type ReportPayload = z.infer<typeof ReportPayloadSchema>;

export const CreateReportRequestSchema = z.object({
  organizationId: Id,
  answers: ReportAnswersSchema,
  shared: z.array(ReportFieldSchema).max(REPORT_FIELDS.length),
  locale: LocaleSchema,
});
export type CreateReportRequest = z.infer<typeof CreateReportRequestSchema>;

export const CreateReportResponseSchema = z.object({
  reportId: Id,
  /** Her case code, shown once; only its peppered hash is stored. */
  code: z.string(),
});
export type CreateReportResponse = z.infer<typeof CreateReportResponseSchema>;

export const OrganizationSummarySchema = z.object({
  id: Id,
  name: z.string(),
  type: OrganizationTypeSchema,
  verified: z.boolean(),
  isDemo: z.boolean(),
});
export type OrganizationSummary = z.infer<typeof OrganizationSummarySchema>;

export const ReferralEventStatusSchema = z.enum([
  "sent", "delivered", "opened", "accepted", "declined", "in_progress", "meeting_booked", "completed", "withdrawn", "overdue",
]);
export type ReferralEventStatus = z.infer<typeof ReferralEventStatusSchema>;

export const DeclineReasonSchema = z.enum(["out_of_area", "not_our_service", "at_capacity", "other"]);
export type DeclineReason = z.infer<typeof DeclineReasonSchema>;

export const TimelineEventSchema = z.object({
  id: z.number().int(),
  status: ReferralEventStatusSchema,
  at: z.iso.datetime(),
  organizationName: z.string().nullable(),
  /** Decline reason id, if any. */
  reason: DeclineReasonSchema.nullable(),
  suggestedOrganization: OrganizationSummarySchema.nullable(),
});
export type TimelineEvent = z.infer<typeof TimelineEventSchema>;

export const ReportMessageSchema = z.object({
  id: z.number().int(),
  sender: z.enum(["survivor", "provider"]),
  body: z.string(),
  createdAt: z.iso.datetime(),
});

export const MyReportSchema = z.object({
  reportId: Id,
  organization: OrganizationSummarySchema,
  status: ReferralStatusSchema,
  createdAt: z.iso.datetime(),
  events: z.array(TimelineEventSchema),
  messages: z.array(ReportMessageSchema),
  /**
   * "<last organization event id>:<last organization message id>". Compared with the mark she
   * saw last (kept on her phone) for the in-app "changed" badge. No notifications are sent.
   */
  changeMark: z.string(),
});
export type MyReport = z.infer<typeof MyReportSchema>;

export const MyReportsResponseSchema = z.object({ reports: z.array(MyReportSchema) });

export const MyReportActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("withdraw"), reportId: Id }),
  z.object({ action: z.literal("message"), reportId: Id, body: z.string().trim().min(1).max(1000) }),
]);
export type MyReportAction = z.infer<typeof MyReportActionSchema>;

/** Partner console: one inbox item (no contents until opened). */
export const InboxItemSchema = z.object({
  id: Id,
  kind: z.enum(["referral", "report"]),
  status: ReferralStatusSchema,
  createdAt: z.iso.datetime(),
  opened: z.boolean(),
  overdue: z.boolean(),
  lastSurvivorMessageId: z.number().int().nullable(),
});
export type InboxItem = z.infer<typeof InboxItemSchema>;

export const InboxActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("open"), id: Id }),
  z.object({ action: z.literal("accept"), id: Id }),
  z.object({
    action: z.literal("decline"),
    id: Id,
    reason: DeclineReasonSchema,
    suggestedOrganizationId: Id.nullable(),
  }),
  z.object({ action: z.literal("in_progress"), id: Id }),
  z.object({ action: z.literal("book"), id: Id }),
  z.object({ action: z.literal("complete"), id: Id }),
  z.object({ action: z.literal("message"), id: Id, body: z.string().trim().min(1).max(1000) }),
]);
export type InboxAction = z.infer<typeof InboxActionSchema>;

export const OpenedReportSchema = z.object({
  id: Id,
  kind: z.enum(["referral", "report"]),
  status: ReferralStatusSchema,
  createdAt: z.iso.datetime(),
  payload: ReportPayloadSchema.nullable(),
  events: z.array(TimelineEventSchema),
  messages: z.array(ReportMessageSchema),
});
export type OpenedReport = z.infer<typeof OpenedReportSchema>;
