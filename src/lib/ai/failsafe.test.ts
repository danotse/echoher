import { describe, expect, it } from "vitest";
import { checkFailsafe } from "./failsafe";
import { stripIdentifiers } from "./strip";

describe("fail-safe keywords", () => {
  it.each([
    "He said he will kill me tonight",
    "I want to die",
    "ዛሬ ማታ ይገድለኛል ብሎኛል",
    "ራሴን ላጥፋ ነው",
    "bilawa yizo new",
    "rasen lateffa new",
    "Inni na ajjeesa jedhe",
    "Albee qaba",
    "He CHOKED ME last night",
    "ዛሬ ባሌ ደበደበኝ",
    "My husband beat me today",
    "Inni har'a na reebe",
  ])("fires on %s", (text) => {
    expect(checkFailsafe(text).hit).toBe(true);
  });

  it.each(["My boss keeps making comments about my clothes", "ሰላም እንዴት ነሽ", "Akkam jirta", "What are my rights at work?"])(
    "stays quiet on %s",
    (text) => {
      expect(checkFailsafe(text).hit).toBe(false);
    },
  );
});

describe("identifier stripping", () => {
  it("removes phones, emails, links and places", () => {
    const out = stripIdentifiers("Call me on 0911 23 45 67 or +251912345678, mail a@b.com, kebele 05, ቀበሌ 12 see www.x.com");
    expect(out).not.toMatch(/0911|912345678|a@b\.com|05|12|www/);
    expect(out).toContain("[phone]");
    expect(out).toContain("[place]");
  });

  it("removes a stated name", () => {
    expect(stripIdentifiers("Hi, my name is Selam and I need help")).toBe("Hi, my name is [name] and I need help");
    expect(stripIdentifiers("ስሜ ሰላም ነው")).toBe("ስሜ [name] ነው");
  });
});
