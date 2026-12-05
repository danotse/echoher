import { z } from "zod";
import { journeyIdSchema } from "@/content/schema";
import { ReferralStatusSchema } from "@/lib/contracts";

export const referralSnapshotSchema = z.object({
  handle: z.string().min(1),
  checkedAt: z.iso.datetime(),
  journeys: z.partialRecord(journeyIdSchema, z.object({
    referralId: z.string().min(1).max(64).optional(),
    status: ReferralStatusSchema,
    expiresAt: z.iso.datetime(),
  })),
});
export type ReferralSnapshot = z.infer<typeof referralSnapshotSchema>;
