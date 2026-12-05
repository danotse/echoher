import { describe, expect, it } from "vitest";
import { loadMessages, mergeMessages } from "./messages";

describe("message fallback", () => {
  it("keeps arrays whole instead of turning them into objects", () => {
    const merged = mergeMessages({ a: ["x", "y"], n: { k: "en" } }, { a: ["ሀ", "ለ"], n: { j: "am" } });
    expect(merged.a).toEqual(["ሀ", "ለ"]);
    expect(merged.n).toEqual({ k: "en", j: "am" });
  });

  it.each(["am", "om", "en"] as const)("gives %s real arrays for weekdays and months", async (locale) => {
    const messages = await loadMessages(locale);
    const disguise = messages.disguise as Record<string, unknown>;
    const common = messages.common as Record<string, Record<string, unknown>>;
    expect(Array.isArray(disguise.weekdays)).toBe(true);
    expect(disguise.weekdays).toHaveLength(7);
    expect(Array.isArray(disguise.monthsGeez)).toBe(true);
    expect(common.calendar.months).toHaveLength(13);
  });
});
