import type { MessageFeature } from "@/i18n/config";

// Temporary "More" list until a nav design exists (CLAUDE.md §6).
export const KITCHEN_DESTINATIONS: ReadonlyArray<{
  href: string;
  ns: MessageFeature;
  titleKey?: string;
}> = [
  { href: "/kitchen/ask", ns: "ask" },
  { href: "/kitchen/now", ns: "now" },
  { href: "/kitchen/taste", ns: "taste" },
  { href: "/kitchen/basics", ns: "basics" },
  { href: "/kitchen/help", ns: "help" },
  { href: "/kitchen/places", ns: "places" },
  { href: "/kitchen/steps", ns: "steps" },
  { href: "/kitchen/rights", ns: "rights" },
  { href: "/kitchen/elders", ns: "elders" },
  { href: "/kitchen/mirror", ns: "mirror" },
  { href: "/kitchen/plan", ns: "plan" },
  { href: "/kitchen/pantry", ns: "pantry" },
  { href: "/kitchen/budget", ns: "budget" },
  { href: "/kitchen/notes", ns: "notes" },
  { href: "/kitchen/notes/new", ns: "notes", titleKey: "new.title" },
  { href: "/kitchen/share", ns: "share" },
  { href: "/kitchen/share/card", ns: "share", titleKey: "card.title" },
  { href: "/kitchen/pins", ns: "pins" },
  { href: "/kitchen/lock", ns: "lock" },
  { href: "/kitchen/key", ns: "key" },
  { href: "/kitchen/setup", ns: "setup" },
  { href: "/kitchen/unlock", ns: "unlock" },
  { href: "/telegram", ns: "telegram" },
];
