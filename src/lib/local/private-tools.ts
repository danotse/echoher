import { z } from "zod";

export const vaultTags = ["threat", "money", "physical", "phone", "children"] as const;
export const tagSchema = z.enum(vaultTags);
export type VaultTag = z.infer<typeof tagSchema>;
export const noteTextSchema = z.string().trim().min(1).max(4000);
const tags = z.array(tagSchema).max(vaultTags.length);
const entry = { id: z.uuid(), createdAt: z.iso.datetime(), tags };
export const photoMimeSchema = z.enum(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"]);
export const vaultItemSchema = z.discriminatedUnion("kind", [
  z.object({ ...entry, kind: z.literal("note"), text: noteTextSchema }),
  z.object({ ...entry, kind: z.literal("photo"), mime: photoMimeSchema }),
]);
export type VaultItem = z.infer<typeof vaultItemSchema>;
export const vaultSchema = z.object({
  items: z.array(vaultItemSchema),
  draft: z.object({
    recipient: z.literal("ewla"),
    itemIds: z.array(z.uuid()).min(1),
    savedAt: z.iso.datetime(),
  }).nullable(),
});
export const emptyVault: z.infer<typeof vaultSchema> = { items: [], draft: null };

export const ratingSchema = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]);
export type Rating = z.infer<typeof ratingSchema>;
export const ratingsSchema = z.record(z.iso.date(), ratingSchema);
export const planModes = ["staying", "leaving"] as const;
export type PlanMode = (typeof planModes)[number];
const steps = z.array(z.number().int().min(0).max(4)).max(5);
export const planSchema = z.object({ staying: steps, leaving: steps });

const MAX_SANTIM = 100_000_000_000;
const santim = z.number().int().min(0).max(MAX_SANTIM);
export const fundSchema = z.object({ balance: santim, goal: santim.min(1).nullable() });
export const emptyFund: z.infer<typeof fundSchema> = { balance: 0, goal: null };

export function parseBirr(input: string) {
  const match = /^(\d{1,10})(?:[.,](\d{1,2}))?$/.exec(input.trim());
  if (!match) return null;
  const value = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  const parsed = santim.min(1).safeParse(value);
  return parsed.success ? parsed.data : null;
}
