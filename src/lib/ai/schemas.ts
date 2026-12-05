// Zod schemas for every structured AI output (CLAUDE.md §9). Prompts live in prompts.ts.
import { z } from "zod";
import { TriageResultSchema } from "@/lib/contracts";

export const TriageSchema = TriageResultSchema;
export type Triage = z.infer<typeof TriageSchema>;

export const RemovedItemSchema = z.object({
  kind: z.enum(["name", "place", "phone", "date", "workplace_or_school", "other"]),
  /** What was taken out, shown only to her so she can check before publishing. */
  text: z.string().max(120),
  /** The short generic phrase put in its place, in her language ("a friend", "a church"). */
  replacement: z.string().max(40),
});

export const CleanStorySchema = z.object({
  cleanText: z.string().max(6000),
  removed: z.array(RemovedItemSchema).max(40),
});
export type CleanStory = z.infer<typeof CleanStorySchema>;

export const ModerationSchema = z.object({
  decision: z.enum(["allow", "block"]),
  /** One short sentence in the commenter's language, shown to them if blocked. */
  reason: z.string().max(200),
});
export type Moderation = z.infer<typeof ModerationSchema>;
