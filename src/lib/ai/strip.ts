// Remove identifiers before text reaches any AI model or is stored (CLAUDE.md §9, rule 1).
// Pattern-based: phone numbers, emails, links, kebele/woreda numbers, and names after
// "my name is" style phrases. TODO(decide): add a name list per language if time allows.

const RULES: Array<[RegExp, string]> = [
  [/[\w.+-]+@[\w-]+\.[\w.]+/g, "[email]"],
  [/\bhttps?:\/\/\S+|\bwww\.\S+/gi, "[link]"],
  // Ethiopian and international phone numbers: +251 9.., 09.., 07.., 011 ..., with spaces/dashes.
  [/(?:\+?251|\b0)[\s-]?\d{1,3}(?:[\s-]?\d){6,8}\b/g, "[phone]"],
  [/\b\d{9,13}\b/g, "[phone]"],
  [/\b(kebele|woreda|wereda|zone|ganda|aanaa)\s*\d+/gi, "[place]"],
  [/(ቀበሌ|ወረዳ)\s*\d+/g, "[place]"],
  [/\b(my name is|i am called|call me|maqaan koo|ani)\s+\p{Lu}\p{L}+/gu, "$1 [name]"],
  [/(ስሜ|ስሜም)\s+\S+/g, "$1 [name]"],
];

export function stripIdentifiers(text: string): string {
  return RULES.reduce((acc, [pattern, replacement]) => acc.replace(pattern, replacement), text);
}
