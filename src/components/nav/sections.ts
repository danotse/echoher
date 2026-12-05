// Bottom navigation (Home.dc.html / Get help / Safety plan PNGs): five sections, and which
// screens belong to each, so the right tab is highlighted. Every feature stays reachable.

export type Section = "home" | "talk" | "learn" | "help" | "safety";

export const TABS: ReadonlyArray<{ section: Section; href: string }> = [
  { section: "home", href: "/kitchen" },
  { section: "talk", href: "/kitchen/ask" },
  { section: "learn", href: "/kitchen/basics" },
  { section: "help", href: "/kitchen/help" },
  { section: "safety", href: "/kitchen/cupboard" },
];

const PREFIXES: ReadonlyArray<[string, Section]> = [
  ["/kitchen/basics", "learn"],
  ["/kitchen/taste", "learn"],
  ["/kitchen/notes", "learn"],
  ["/kitchen/help", "help"],
  ["/kitchen/places", "help"],
  ["/kitchen/steps", "help"],
  ["/kitchen/rights", "help"],
  ["/kitchen/elders", "help"],
  ["/kitchen/share", "help"],
  ["/kitchen/cupboard", "safety"],
  ["/kitchen/plan", "safety"],
  ["/kitchen/pantry", "safety"],
  ["/kitchen/mirror", "safety"],
  ["/kitchen/budget", "safety"],
  ["/kitchen/pins", "safety"],
  ["/kitchen/lock", "safety"],
  ["/kitchen/key", "safety"],
  ["/kitchen/ask", "talk"],
];

/** Screens with their own bottom controls (chat box, PIN pad, crisis buttons) hide the bar. */
const HIDDEN = ["/kitchen/ask", "/kitchen/setup", "/kitchen/unlock", "/kitchen/now"];

export function sectionOf(pathname: string): Section {
  if (pathname === "/kitchen") return "home";
  return PREFIXES.find(([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`))?.[1] ?? "home";
}

export function navHidden(pathname: string): boolean {
  return HIDDEN.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/** Extra links shown inside a section so nothing from the old "More" list is lost. */
export const SECTION_LINKS: Record<"learn" | "help" | "safety", ReadonlyArray<{ href: string; label: string }>> = {
  learn: [
    { href: "/kitchen/notes", label: "notes.title" },
    { href: "/kitchen/notes/new", label: "notes.new.title" },
  ],
  help: [
    { href: "/kitchen/share/report", label: "home.tiles.reportTitle" },
    { href: "/kitchen/share/reports", label: "report.mine.title" },
    { href: "/kitchen/share", label: "share.title" },
    { href: "/kitchen/share/card", label: "share.card.title" },
    { href: "/helper", label: "helper.title" },
  ],
  safety: [
    { href: "/kitchen/plan", label: "plan.title" },
    { href: "/kitchen/pantry", label: "pantry.title" },
    { href: "/kitchen/mirror", label: "mirror.title" },
    { href: "/kitchen/budget", label: "budget.title" },
    { href: "/kitchen/pins", label: "pins.title" },
    { href: "/kitchen/lock", label: "lock.title" },
    { href: "/kitchen/key", label: "key.title" },
    { href: "/telegram", label: "telegram.title" },
  ],
};
