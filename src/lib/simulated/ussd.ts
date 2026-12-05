// USSD menu simulator (CLAUDE.md §4: simulated, /demo/ussd). No network or operator is
// contacted; this models the menu a basic phone would show. Pure, so it is easy to test.
import type { Service } from "@/content/schema";

export const USSD_CODE = "*811#";
export const USSD_LESSON_LIMIT = 5;
export const USSD_SERVICE_LIMIT = 4;

export type UssdState =
  | { screen: "home" }
  | { screen: "lessons" }
  | { screen: "lesson"; index: number }
  | { screen: "areas" }
  | { screen: "services"; area: Service["area"] }
  | { screen: "call" }
  | { screen: "ended"; dial: boolean };

export type UssdStep = { state: UssdState; invalid: boolean };

const AREAS: Service["area"][] = ["adama", "addis"];
const home: UssdState = { screen: "home" };

/** The next screen for her reply. `lessonCount` caps the lesson menu. */
export function ussdReply(state: UssdState, input: string, lessonCount: number): UssdStep {
  const choice = input.trim();
  const go = (next: UssdState): UssdStep => ({ state: next, invalid: false });
  const stay: UssdStep = { state, invalid: true };
  const n = Number.parseInt(choice, 10);

  switch (state.screen) {
    case "home":
      if (choice === "1") return go({ screen: "lessons" });
      if (choice === "2") return go({ screen: "areas" });
      if (choice === "3") return go({ screen: "call" });
      if (choice === "0") return go({ screen: "ended", dial: false });
      return stay;
    case "lessons":
      if (choice === "0") return go(home);
      if (n >= 1 && n <= Math.min(lessonCount, USSD_LESSON_LIMIT)) return go({ screen: "lesson", index: n - 1 });
      return stay;
    case "lesson":
      if (choice === "0") return go({ screen: "lessons" });
      if (choice === "00") return go(home);
      return stay;
    case "areas":
      if (choice === "0") return go(home);
      if (n >= 1 && n <= AREAS.length) return go({ screen: "services", area: AREAS[n - 1] });
      return stay;
    case "services":
      if (choice === "0") return go({ screen: "areas" });
      if (choice === "00") return go(home);
      return stay;
    case "call":
      if (choice === "1") return go({ screen: "ended", dial: true });
      if (choice === "0") return go(home);
      return stay;
    case "ended":
      return stay;
  }
}

export const ussdAreas = AREAS;

/** Services for an area, nearest first, as a short USSD list. */
export function ussdServices(services: Service[], area: Service["area"]): Service[] {
  return services
    .filter((s) => s.distanceKm[area] !== undefined)
    .sort((a, b) => (a.distanceKm[area] ?? 0) - (b.distanceKm[area] ?? 0))
    .slice(0, USSD_SERVICE_LIMIT);
}
