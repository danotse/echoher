import type { HelperAnswer, HelperCheck } from "@/content/schema";

export type HelperAnswers = Partial<Record<string, HelperAnswer>>;
export type Suggestion = {
  /** now: an urgent question was not answered "no"; support: any concern; none: all "no". */
  level: "now" | "support" | "none";
  /** Question ids she answered "yes" or "sometimes" to, in question order. */
  signs: string[];
};

// Deterministic and on the phone: no AI, nothing leaves the device.
export function suggest(questions: HelperCheck["questions"], answers: HelperAnswers): Suggestion {
  const flagged = questions.filter(({ id }) => answers[id] === "yes" || answers[id] === "sometimes");
  const level = flagged.some((q) => q.urgent) ? "now" : flagged.length ? "support" : "none";
  return { level, signs: flagged.map(({ id }) => id) };
}
