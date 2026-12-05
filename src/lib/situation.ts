"use client";

import type { Situation } from "@/lib/contracts";
import { useSpace } from "@/lib/crypto";

// "What's happening?" on the home screen (CLAUDE.md §1). Her choice is stored only on her
// phone (encrypted settings) and only used there to filter content. Never sent anywhere.

export const SITUATION_CHOICES = [
  { id: "home", situations: ["partner", "family"] },
  { id: "trusted", situations: ["trusted_person"] },
  { id: "work_school", situations: ["workplace_school"] },
  // NOTE(design-conflict): Home.dc.html has no chip for domestic workers / trafficking;
  // CLAUDE.md §1 requires every situation, so it is added before "Rather not say".
  { id: "domestic_work", situations: ["domestic_work_trafficking"] },
  { id: "online", situations: ["online"] },
  { id: "stranger", situations: ["stranger_public"] },
  { id: "marriage", situations: ["marriage_practices"] },
  { id: "conflict", situations: ["conflict"] },
  { id: "rather_not", situations: null },
] as const satisfies ReadonlyArray<{ id: string; situations: readonly Situation[] | null }>;

export type SituationChoiceId = (typeof SITUATION_CHOICES)[number]["id"];

export function isSituationChoice(value: unknown): value is SituationChoiceId {
  return SITUATION_CHOICES.some((c) => c.id === value);
}

/** The content situations for her choice, or null for "show everything". */
export function situationsFor(choice: SituationChoiceId | null | undefined): readonly Situation[] | null {
  return SITUATION_CHOICES.find((c) => c.id === choice)?.situations ?? null;
}

/** True if a content item tagged with `tags` fits her choice (everything fits no choice). */
export function matchesSituation(tags: readonly string[], choice: SituationChoiceId | null | undefined): boolean {
  const wanted = situationsFor(choice);
  return !wanted || tags.some((tag) => (wanted as readonly string[]).includes(tag));
}

/**
 * For owner B's screens (lessons, check, journeys, directory):
 *   const fits = useSituationFilter(); items.filter((i) => fits(i.situations))
 */
export function useSituationFilter(): (tags: readonly string[]) => boolean {
  const { settings } = useSpace();
  const choice = settings?.situation ?? null;
  return (tags) => matchesSituation(tags, choice);
}
