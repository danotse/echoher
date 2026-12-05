import am from "@/content/am/phrase-words.json";
import en from "@/content/en/phrase-words.json";
import type { Locale } from "@/i18n/config";

// Recovery phrases: 4 kitchen words in her language, so they can sit on a shopping list.
// 128 words per list, 4 distinct → about 27.6 bits; guessing is stopped by per-name and per-address rate limits.
// TODO(review): Afaan Oromo word list from a native speaker; until then om uses Amharic.

export const PHRASE_WORDS = 4;

const LISTS: Record<Locale, readonly string[]> = { am, en, om: am };

export function generatePhrase(locale: Locale): string[] {
  const list = LISTS[locale];
  const out: string[] = [];
  while (out.length < PHRASE_WORDS) {
    // Rejection sampling keeps every word equally likely for any list length.
    const [byte] = crypto.getRandomValues(new Uint8Array(1));
    const limit = 256 - (256 % list.length);
    const word = list[byte % list.length];
    // Distinct words read naturally as a shopping list (costs under half a bit).
    if (byte < limit && !out.includes(word)) out.push(word);
  }
  return out;
}

/** The exact string used as the password: lower case, single spaces. */
export function normalizePhrase(value: string): string {
  return value.normalize("NFC").toLowerCase().replace(/[\s,،፣።.;]+/g, " ").trim();
}
