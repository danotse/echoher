import { services } from "@/content";
import type { JourneyId } from "@/content/schema";

/** Consent levels, innermost first (Consent.dc.html). */
export const LEVELS = ["me", "counselor", "legal", "police"] as const;
export type Level = (typeof LEVELS)[number];

export function isLevel(value: unknown): value is Level {
  return typeof value === "string" && (LEVELS as readonly string[]).includes(value);
}

/** The directory service a level's referral card goes to, if one is listed. */
export function serviceFor(level: "legal" | "police"): string | null {
  const journey: JourneyId = level;
  return services.find((s) => s.journey === journey)?.id ?? null;
}
