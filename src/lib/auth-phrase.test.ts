import { describe, expect, it } from "vitest";
import am from "@/content/am/phrase-words.json";
import en from "@/content/en/phrase-words.json";
import { generatePhrase, normalizePhrase } from "./auth-phrase";

describe("recovery phrase", () => {
  it("has 128 unique single words per language", () => {
    for (const list of [am, en]) {
      expect(list).toHaveLength(128);
      expect(new Set(list).size).toBe(128);
      for (const w of list) expect(w).toMatch(/^\S+$/);
    }
  });

  it("generates 4 words from her language's list", () => {
    for (let i = 0; i < 50; i++) {
      const words = generatePhrase("am");
      expect(words).toHaveLength(4);
      expect(new Set(words).size).toBe(4);
      for (const w of words) expect(am).toContain(w);
    }
    expect(en).toContain(generatePhrase("en")[0]);
  });

  it("normalizes how she types it back", () => {
    expect(normalizePhrase("  Teff,  Honey\nsalt  Mango ")).toBe("teff honey salt mango");
    expect(normalizePhrase("ሽሮ፣ ቡና  ጨው ማር።")).toBe("ሽሮ ቡና ጨው ማር");
  });
});
