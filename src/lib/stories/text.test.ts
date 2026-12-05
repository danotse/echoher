import { describe, expect, it } from "vitest";
import { excerptOf, readMinutes, splitStory } from "./text";

describe("story text", () => {
  it("uses the first sentence as the title", () => {
    expect(splitStory("The day I said no. My mother sat next to me.")).toEqual({
      title: "The day I said no",
      rest: "My mother sat next to me.",
    });
  });
  it("splits on the Ethiopic full stop", () => {
    expect(splitStory("ሽማግሌዎቹን እምቢ ያልኩበት ቀን። እናቴ አጠገቤ ተቀምጣ ነበር።").title).toBe("ሽማግሌዎቹን እምቢ ያልኩበት ቀን");
  });
  it("keeps the whole text when there is only one sentence", () => {
    const one = "word ".repeat(30).trim();
    const { title, rest } = splitStory(one);
    expect(rest).toBe(one);
    expect(title.endsWith("…")).toBe(true);
  });
  it("estimates at least one minute and shortens excerpts", () => {
    expect(readMinutes("short")).toBe(1);
    expect(excerptOf("a ".repeat(100), 20).endsWith("…")).toBe(true);
  });
});
