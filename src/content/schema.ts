import { z } from "zod";

export const situationIds = [
  "partner", "family", "trusted_person", "workplace_school",
  "domestic_work_trafficking", "stranger_public", "online",
  "marriage_practices", "conflict",
] as const;
export const situationSchema = z.enum(situationIds);
export const localeSchema = z.enum(["am", "om", "en"]);

const localizedSchema = z.object({ am: z.string().min(1), om: z.string().min(1), en: z.string().min(1) });
const reviewSchema = z.object({ reviewer: z.string().min(1), reviewedAt: z.string().date() });
export const journeyIds = ["legal", "health", "safety", "police", "work", "office", "digital"] as const;
export const journeyIdSchema = z.enum(journeyIds);
export type JourneyId = z.infer<typeof journeyIdSchema>;
export const serviceCategories = [
  "hotline", "legal", "health", "shelter", "support", "office",
  "migrant", "disability", "child", "police", "work", "digital",
] as const;
export const serviceCategorySchema = z.enum(serviceCategories);
export const areaIds = ["adama", "addis"] as const;
export const areaSchema = z.enum(areaIds);
export const lessonSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/), situations: z.array(situationSchema).min(1),
  title: z.string().min(1), summary: z.string().min(1), sections: z.array(z.object({ heading: z.string().min(1), body: z.string().min(1) })).min(1),
  audio: z.string().nullable(), review: reviewSchema.nullable(),
  scenarioIds: z.array(z.string().regex(/^[a-z0-9-]+$/)).min(1),
});
export const journeySchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/), situations: z.array(situationSchema).min(1), title: z.string().min(1),
  steps: z.array(z.object({ title: z.string().min(1), whatMayHappen: z.string().min(1), choices: z.array(z.string().min(1)) })).min(1),
  review: reviewSchema.nullable(),
});

export const guideSchema = z.object({
  situations: z.array(situationSchema).min(1),
  eyebrow: z.string().min(1),
  title: z.string().min(1),
  intro: z.string().min(1),
  itemsTitle: z.string().min(1),
  items: z.array(z.string().min(1)).min(1),
  extra: z.object({
    label: z.string().min(1),
    title: z.string().min(1),
    body: z.string().min(1).optional(),
    prompts: z.array(z.string().min(1)).optional(),
  }),
  advocate: z.object({ label: z.string().min(1), title: z.string().min(1) }).optional(),
  review: reviewSchema.nullable(),
  sources: z.array(z.object({ title: z.string().min(1), url: z.url() })).default([]),
});

export const helpContentSchema = z.object({
  hotline: z.object({ label: z.string().min(1), languages: z.string().min(1) }),
  featured: z.array(z.object({ serviceId: z.string().min(1), label: z.string().min(1) })).min(1),
});
export const scenarioSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/), situations: z.array(situationSchema).min(1), title: z.string().min(1),
  prompt: z.string().min(1), choices: z.array(z.object({ label: z.string().min(1), feedback: z.string().min(1) })).min(2),
  audio: z.string().nullable(), review: reviewSchema.nullable(),
  resultTitle: z.string().min(1),
});
export const helperAnswerIds = ["yes", "sometimes", "no"] as const;
export type HelperAnswer = (typeof helperAnswerIds)[number];
/** Helper mode check: six spoken questions; "yes" always means a concern. */
export const helperCheckSchema = z.object({
  situations: z.array(situationSchema).min(1),
  answers: z.object({ yes: z.string().min(1), sometimes: z.string().min(1), no: z.string().min(1) }),
  questions: z.array(z.object({
    id: z.string().regex(/^[a-z0-9-]+$/), text: z.string().min(1), sign: z.string().min(1),
    urgent: z.boolean(), audio: z.string().nullable(),
  })).length(6),
  review: reviewSchema.nullable(),
});
export type HelperCheck = z.infer<typeof helperCheckSchema>;
export const crisisTextSchema = z.object({ title: z.string(), intro: z.string(), numbers: z.array(z.object({ label: z.string(), number: z.string() })).min(3), footer: z.string() });
export const confidentialitySchema = z.object({ title: z.string(), notice: z.string(), limits: z.array(z.string()).min(1), reviewer: z.string(), reviewedAt: z.string().date() });
export const serviceSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/), type: z.string().min(1), region: z.string().min(1), city: z.string().min(1),
  name: localizedSchema, phone: z.string().nullable(), hours: z.string().min(1), isFree: z.boolean(), languages: z.array(localeSchema),
  accessibility: z.string().min(1), verifiedAt: z.string().datetime().nullable(), situations: z.array(situationSchema).min(1),
  categories: z.array(serviceCategorySchema).min(1),
  area: areaSchema,
  distanceKm: z.partialRecord(areaSchema, z.number().nonnegative()),
  description: localizedSchema,
  journey: journeyIdSchema,
});
export type Lesson = z.infer<typeof lessonSchema>;
export type Journey = z.infer<typeof journeySchema>;
export type Scenario = z.infer<typeof scenarioSchema>;
export type Service = z.infer<typeof serviceSchema>;
export type Situation = z.infer<typeof situationSchema>;
