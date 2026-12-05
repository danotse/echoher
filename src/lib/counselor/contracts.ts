import { z } from "zod";
import {
  AbuseTypeSchema, ChatMessageSchema, CounselorConversationSchema, LocaleSchema,
  OrganizationSummarySchema, ReferralStatusSchema,
} from "@/lib/contracts";

export const counselorIdSchema = z.string().min(1).max(64);
const id = counselorIdSchema;
export const queueItemSchema = CounselorConversationSchema
  .pick({ conversationId: true, handle: true, riskLevel: true, duressAlertAt: true })
  .extend({
    assignment: z.enum(["waiting", "mine", "taken"]),
    locale: LocaleSchema.nullable(),
    abuseTypes: z.array(AbuseTypeSchema),
    waitingSince: z.iso.datetime(),
  });
export type QueueItem = z.infer<typeof queueItemSchema>;

export const reportPreviewSchema = z.object({
  id, organization: OrganizationSummarySchema, status: ReferralStatusSchema,
});
export const counselorQueueSchema = z.object({
  rows: z.array(queueItemSchema),
  organizations: z.array(OrganizationSummarySchema),
});
export const counselorThreadSchema = z.object({
  conversation: CounselorConversationSchema,
  messages: z.array(ChatMessageSchema),
  notes: z.array(z.object({ id, text: z.string(), createdAt: z.iso.datetime() })),
  reports: z.array(reportPreviewSchema),
});

export const counselorActionSchema = z.discriminatedUnion("action", [
  z.object({ conversationId: id, action: z.enum(["claim", "open", "release", "resolve", "checkIn"]) }),
  z.object({ conversationId: id, action: z.literal("message"), body: z.string().trim().min(1).max(4000) }),
  z.object({ conversationId: id, action: z.literal("note"), body: z.string().trim().min(1).max(1000) }),
  z.object({ conversationId: id, action: z.literal("refer"), organizationId: id }),
  z.object({ conversationId: id, action: z.literal("openReport"), reportId: id }),
]);
export type CounselorAction = z.infer<typeof counselorActionSchema>;
