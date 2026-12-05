import "server-only";

// Addis AI listener (AI_LISTENER_PROVIDER=addis). Amharic and Afaan Oromo only, not
// streamed, 5 s limit; on any problem the caller falls back to OpenRouter.
// Request shape from the team's prepared model-comparison script.
// TODO(verify): whether Addis AI has a dedicated system-instruction field (see their docs).

export const ADDIS_TIMEOUT_MS = 5000;

export function addisEnabled(): boolean {
  return process.env.AI_LISTENER_PROVIDER === "addis" && Boolean(process.env.ADDIS_AI_API_KEY);
}

export async function addisReply(args: {
  instructions: string;
  conversation: string;
  language: "am" | "om";
}): Promise<string | null> {
  const base = process.env.ADDIS_AI_BASE_URL?.trim() || "https://api.addisassistant.com";
  try {
    const res = await fetch(`${base.replace(/\/$/, "")}/api/v1/chat_generate`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": process.env.ADDIS_AI_API_KEY ?? "" },
      body: JSON.stringify({
        prompt: `${args.instructions}\n\n---\n${args.conversation}`,
        target_language: args.language,
        generation_config: { maxOutputTokens: 300 },
      }),
      signal: AbortSignal.timeout(ADDIS_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    // Observed shape: { status: "success", data: { response_text, finish_reason } }.
    const json = (await res.json()) as {
      data?: { response_text?: unknown; finish_reason?: unknown };
    };
    if (json.data?.finish_reason && json.data.finish_reason !== "stop") return null;
    const text = json.data?.response_text;
    return typeof text === "string" && text.trim() ? text.trim() : null;
  } catch {
    return null;
  }
}
