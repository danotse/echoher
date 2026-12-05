import { z } from "zod";
import {
  LookupReferralRequestSchema,
  ReferralMessageSchema,
  ReferralStatusSchema,
  SendReferralMessageRequestSchema,
} from "@/lib/contracts";

const referralId = SendReferralMessageRequestSchema.shape.referralId;
const body = SendReferralMessageRequestSchema.shape.body;
const code = LookupReferralRequestSchema.shape.code;
const opened = { referralId, code };

export const providerActionSchema = z.discriminatedUnion("action", [
  z.object({ ...opened, action: z.literal("poll") }),
  z.object({ ...opened, action: z.literal("accept"), body }),
  z.object({ ...opened, action: z.literal("message"), body }),
  z.object({ ...opened, action: z.literal("status"), status: z.enum(["meeting_booked", "completed", "declined"]) }),
]);

export type ProviderAction = z.infer<typeof providerActionSchema>;

export const providerSnapshotSchema = z.object({
  referralId,
  status: ReferralStatusSchema,
  expiresAt: z.iso.datetime(),
  messages: z.array(ReferralMessageSchema),
});
export type ProviderSnapshot = z.infer<typeof providerSnapshotSchema>;

export const accessQuerySchema = z.object({
  referralId,
  cursor: z.string().min(1).max(64).optional(),
});

export const accessPageSchema = z.object({
  views: z.array(z.object({ id: z.string(), provider: z.string(), viewedAt: z.iso.datetime() })),
  cursor: z.string().nullable(),
});
export type AccessPage = z.infer<typeof accessPageSchema>;

export const proposeReferralSchema = z.object({
  conversationId: z.string().min(1).max(64),
  serviceId: z.string().min(1).max(64),
});
