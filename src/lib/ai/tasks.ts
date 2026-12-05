import "server-only";
import type { Locale } from "@/i18n/config";
import { CONTENT_ENTRIES, knownContentIds } from "./content";
import { generateStructured } from "./models";
import { cleanStorySystemPrompt, moderateSystemPrompt, triageSystemPrompt } from "./prompts";
import { CleanStorySchema, ModerationSchema, TriageSchema, type CleanStory, type Moderation, type Triage } from "./schemas";
import { stripIdentifiers } from "./strip";

const TRIAGE_INSTRUCTIONS = triageSystemPrompt({ contentIndex: CONTENT_ENTRIES });

/** Triage of a conversation. Input lines are already stripped of identifiers. */
export async function triageConversation(lines: Array<{ sender: string; body: string }>): Promise<Triage> {
  const transcript = lines.map((l) => `${l.sender === "survivor" ? "her" : l.sender}: ${l.body}`).join("\n");
  const result = await generateStructured({ schema: TriageSchema, instructions: TRIAGE_INSTRUCTIONS, prompt: transcript });
  return {
    ...result,
    suggestedContentIds: knownContentIds(result.suggestedContentIds),
    // Belt and braces: facts may be shared with a counselor, so strip identifiers again.
    keyFacts: [...new Set(result.keyFacts.map((f) => stripIdentifiers(f).trim()).filter(Boolean))],
  };
}

/** De-identifies a story; she approves the result before anything is published. */
export async function cleanStory(text: string, locale: Locale): Promise<CleanStory> {
  return generateStructured({
    schema: CleanStorySchema,
    instructions: cleanStorySystemPrompt,
    // Patterns first (phones, emails...), then the model for names and places.
    prompt: `Language: ${locale}\n\nStory:\n${stripIdentifiers(text)}`,
  });
}

/** Comment moderation. Fails closed: if every model fails, the caller blocks the comment. */
export async function moderateComment(text: string, locale: Locale): Promise<Moderation> {
  return generateStructured({
    schema: ModerationSchema,
    instructions: moderateSystemPrompt,
    prompt: `Language: ${locale}\n\nComment:\n${text}`,
  });
}
