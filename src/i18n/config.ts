export const locales = ["am", "om", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "am";

// Locale lives in a cookie, never in the URL (CLAUDE.md §10).
export const LOCALE_COOKIE = "NEXT_LOCALE";

// Missing strings fall back om → am → en.
export const fallbackChain: Record<Locale, Locale[]> = {
  am: ["am", "en"],
  om: ["om", "am", "en"],
  en: ["en"],
};

// One file per feature under src/messages/<locale>/<feature>.json. Add new features here.
export const messageFeatures = [
  "common",
  "report",
  "crisis",
  "disguise",
  "setup",
  "unlock",
  "home",
  "ask",
  "now",
  "share",
  "pins",
  "lock",
  "key",
  "notes",
  "telegram",
  "taste",
  "basics",
  "help",
  "places",
  "steps",
  "rights",
  "elders",
  "mirror",
  "plan",
  "pantry",
  "budget",
  "helper",
  "staff",
  "demo",
] as const;
export type MessageFeature = (typeof messageFeatures)[number];

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (locales as readonly string[]).includes(value);
}
