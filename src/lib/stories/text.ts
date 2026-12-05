// Title, excerpt and reading time from a story's text. The share screen has no title field,
// so the first sentence is the title (Stories.dc.html shows a title and a quoted line).

const SENTENCE_END = /([.!?።፧]+)(\s+|$)/u;
const MAX_TITLE = 80;
const WORDS_PER_MINUTE = 160;

export function splitStory(text: string): { title: string; rest: string } {
  const clean = text.trim();
  const match = SENTENCE_END.exec(clean);
  if (match && match.index > 0) {
    const cut = match.index + match[1].length;
    const title = clean.slice(0, cut).trim();
    const rest = clean.slice(cut).trim();
    if (title.length <= MAX_TITLE && rest) return { title: title.replace(/[.።]+$/u, ""), rest };
  }
  // One long sentence: shorten it for the title and keep the full text as the body.
  const short = clean.length > MAX_TITLE ? `${clean.slice(0, MAX_TITLE).replace(/\s+\S*$/u, "")}…` : clean;
  return { title: short, rest: clean };
}

export function excerptOf(rest: string, max = 120): string {
  const flat = rest.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max).replace(/\s+\S*$/u, "")}…` : flat;
}

export function readMinutes(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}
