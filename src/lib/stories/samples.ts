import { z } from "zod";
import amStories from "@/content/am/stories.json";
import enStories from "@/content/en/stories.json";
import type { Locale } from "@/i18n/config";
import { StorySummarySchema, type StoryDetail, type StorySummary } from "@/lib/contracts";
import { excerptOf, readMinutes, splitStory } from "./text";

// Synthetic sample stories (safety rule 10), shown with a "Sample" label as in the designs.
// They live in content, not the database, so they can't receive comments.

const sampleSchema = z.array(
  z.object({
    id: z.string().startsWith("sample-"),
    body: z.string().min(1),
    comments: z.array(
      z.object({
        id: z.string(),
        authorRole: z.enum(["community", "counselor"]),
        counselorInitial: z.string().max(2).nullable(),
        body: z.string(),
      }),
    ),
  }),
);

// Afaan Oromo samples fall back to Amharic until reviewed ones exist.
const SAMPLES = { am: sampleSchema.parse(amStories), en: sampleSchema.parse(enStories) };
const SAMPLE_DATE = "2026-12-01T09:00:00.000Z";

export const isSampleId = (id: string) => id.startsWith("sample-");

function samplesFor(locale: Locale) {
  return locale === "en" ? SAMPLES.en : SAMPLES.am;
}

export function sampleStory(id: string, locale: Locale): StoryDetail | null {
  const item = samplesFor(locale).find((s) => s.id === id);
  if (!item) return null;
  const { title, rest } = splitStory(item.body);
  return {
    id: item.id,
    title,
    excerpt: excerptOf(rest),
    body: rest,
    locale: locale === "en" ? "en" : "am",
    readMinutes: readMinutes(item.body),
    commentCount: item.comments.length,
    sample: true,
    createdAt: SAMPLE_DATE,
    counselorReplies: true,
    comments: item.comments.map((c) => ({ ...c, createdAt: SAMPLE_DATE })),
  };
}

export function sampleSummaries(locale: Locale): StorySummary[] {
  return samplesFor(locale).flatMap((s) => {
    const detail = sampleStory(s.id, locale);
    if (!detail) return [];
    return [StorySummarySchema.parse(detail)];
  });
}
