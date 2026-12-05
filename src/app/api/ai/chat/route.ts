import type { ModelMessage } from "ai";
import { NextResponse } from "next/server";
import {
  ListenerRequestSchema,
  STREAM_FAILSAFE_MARKER,
  type FailsafeReason,
  type ListenerJsonResponse,
} from "@/lib/contracts";
import { addisEnabled, addisReply } from "@/lib/ai/addis";
import { CONTENT_ENTRIES } from "@/lib/ai/content";
import { checkFailsafe } from "@/lib/ai/failsafe";
import { AiUnavailableError, streamListener } from "@/lib/ai/models";
import { listenerSystemPrompt, waitingForCounselorNote } from "@/lib/ai/prompts";
import { stripIdentifiers } from "@/lib/ai/strip";
import { addMessage, markUrgent, openOrCreateConversation, recentMessages, survivorSession } from "@/lib/chat/server";
import { allow, clientAddress } from "@/lib/rate-limit";

// The AI listener (CLAUDE.md §9). Order matters:
// 1. deterministic fail-safe on her raw words, before any AI call;
// 2. identifiers stripped before storing or sending anything to a model;
// 3. listener model (Addis first if enabled), 8 s to first words, fallback model, then fail-safe.

export const maxDuration = 30;

const INSTRUCTIONS = listenerSystemPrompt({ contentTitles: CONTENT_ENTRIES });
const WAITING_NOTE = waitingForCounselorNote;

function json(body: ListenerJsonResponse) {
  return NextResponse.json(body);
}

export async function POST(request: Request) {
  const session = await survivorSession(request.headers);
  if (!session) return NextResponse.json({ error: "unauthorized", showCrisisCard: false }, { status: 401 });

  const [perUser, perAddress] = await Promise.all([
    allow("ai-chat-user", session.user.id, 15, "5 m"),
    allow("ai-chat-addr", clientAddress(request.headers), 40, "5 m"),
  ]);
  if (!perUser || !perAddress) {
    return NextResponse.json({ error: "rate_limited", showCrisisCard: false }, { status: 429 });
  }

  const parsed = ListenerRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad_request", showCrisisCard: false }, { status: 400 });
  const { body, locale, quick } = parsed.data;

  const convo = await openOrCreateConversation(session.user.id, parsed.data.conversationId);
  const clean = stripIdentifiers(body);
  await addMessage(convo.id, "survivor", clean, locale);

  const failsafe: FailsafeReason | null = quick === "not_safe" ? "not_safe" : checkFailsafe(body).hit ? "keyword" : null;
  if (failsafe) {
    await markUrgent(convo.id);
    return json({ conversationId: convo.id, failsafe, handoff: false });
  }

  // A counselor has joined: the AI steps back. While she is still waiting for one, Echo keeps
  // her company (she should never be left talking to silence).
  if (convo.status === "with_counselor") {
    return json({ conversationId: convo.id, failsafe: null, handoff: true });
  }
  const instructions = convo.status === "waiting" ? `${INSTRUCTIONS}\n\n${WAITING_NOTE}` : INSTRUCTIONS;

  const history = await recentMessages(convo.id);
  const messages: ModelMessage[] = history
    .filter((m) => m.sender !== "counselor")
    .map((m) => ({ role: m.sender === "survivor" ? "user" : "assistant", content: m.body }));

  // Optional Addis AI listener for Amharic / Afaan Oromo: 5 s, not streamed.
  if (addisEnabled() && locale !== "en") {
    const conversation = history.map((m) => `${m.sender === "survivor" ? "Her" : "Echo"}: ${m.body}`).join("\n");
    const reply = await addisReply({ instructions, conversation, language: locale });
    if (reply) {
      await addMessage(convo.id, "ai", reply);
      return textResponse(convo.id, (async function* () {
        yield reply;
      })(), false);
    }
  }

  try {
    const stream = await streamListener({ instructions, messages });
    return textResponse(convo.id, stream, true);
  } catch (error) {
    if (!(error instanceof AiUnavailableError)) throw error;
    console.error("listener unavailable", error.cause instanceof Error ? error.cause.message : "unknown");
    return json({ conversationId: convo.id, failsafe: "ai_error", handoff: false });
  }
}

/** Plain-text stream to her phone; the full reply is saved when it ends. */
function textResponse(conversationId: string, parts: AsyncIterable<string>, save: boolean) {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let text = "";
      try {
        for await (const part of parts) {
          text += part;
          controller.enqueue(encoder.encode(part));
        }
        if (save && text.trim()) await addMessage(conversationId, "ai", text.trim());
      } catch (error) {
        console.error("listener stream failed", error instanceof Error ? error.message : "unknown");
        if (save && text.trim()) await addMessage(conversationId, "ai", text.trim()).catch(() => {});
        controller.enqueue(encoder.encode(STREAM_FAILSAFE_MARKER));
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
      "x-conversation-id": conversationId,
    },
  });
}
