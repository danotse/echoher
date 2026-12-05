import { contentIds, getJourney, getLesson, getScenario } from "@/content";
import type { ContentEntry } from "./prompts";

// Curated content the AI may point to (CLAUDE.md §9). Titles in English for the prompts.
export const CONTENT_ENTRIES: ContentEntry[] = contentIds.map((id) => ({
  id,
  title: (getLesson(id, "en") ?? getJourney(id, "en") ?? getScenario(id, "en"))?.title ?? id,
}));

const KNOWN = new Set(contentIds);

/** Drops any id the model invented. */
export function knownContentIds(ids: string[]): string[] {
  return ids.filter((id) => KNOWN.has(id));
}
