"use client";

import {
  ConversationViewSchema,
  HandoffResponseSchema,
  ListenerJsonResponseSchema,
  PollMessagesResponseSchema,
  SendMessageResponseSchema,
  STREAM_FAILSAFE_MARKER,
  TriageResponseSchema,
  type ConversationView,
  type FailsafeReason,
  type HandoffResponse,
  type ListenerRequest,
  type PollMessagesResponse,
  type SendMessageResponse,
  type SharedChoices,
  type TriageResponse,
} from "@/lib/contracts";

// Her side of the chat, in the browser. Every failure path ends in the fail-safe, never a raw error.

const CLIENT_TIMEOUT_MS = 25_000;

export type Loaded = { ok: true; view: ConversationView } | { ok: false; error: "unauthorized" | "offline" | "error" };

export async function loadConversation(): Promise<Loaded> {
  try {
    const res = await fetch("/api/chat/conversation", { cache: "no-store", credentials: "same-origin" });
    if (res.status === 401) return { ok: false, error: "unauthorized" };
    const view = ConversationViewSchema.safeParse(await res.json());
    return view.success ? { ok: true, view: view.data } : { ok: false, error: "error" };
  } catch {
    return { ok: false, error: navigator.onLine ? "error" : "offline" };
  }
}

export type SendOutcome =
  | { kind: "reply"; conversationId: string }
  | { kind: "failsafe"; reason: FailsafeReason; conversationId: string | null }
  | { kind: "handoff"; conversationId: string }
  | { kind: "unauthorized" }
  | { kind: "rate_limited" };

/** Sends her message; streams Echo's words into `onText`. */
export async function sendMessage(req: ListenerRequest, onText: (text: string) => void): Promise<SendOutcome> {
  let res: Response;
  try {
    res = await fetch("/api/ai/chat", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(req),
      signal: AbortSignal.timeout(CLIENT_TIMEOUT_MS),
    });
  } catch {
    return { kind: "failsafe", reason: "ai_error", conversationId: req.conversationId ?? null };
  }
  if (res.status === 401) return { kind: "unauthorized" };
  if (res.status === 429) return { kind: "rate_limited" };
  const conversationId = res.headers.get("x-conversation-id");

  if (res.ok && res.headers.get("content-type")?.startsWith("text/plain") && res.body && conversationId) {
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let text = "";
    try {
      for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
        text += decoder.decode(chunk.value, { stream: true });
        if (text.includes(STREAM_FAILSAFE_MARKER)) {
          onText(text.replace(STREAM_FAILSAFE_MARKER, ""));
          return { kind: "failsafe", reason: "ai_error", conversationId };
        }
        onText(text);
      }
    } catch {
      return { kind: "failsafe", reason: "ai_error", conversationId };
    }
    return text.trim() ? { kind: "reply", conversationId } : { kind: "failsafe", reason: "ai_error", conversationId };
  }

  const json = ListenerJsonResponseSchema.safeParse(await res.json().catch(() => null));
  if (!json.success) return { kind: "failsafe", reason: "ai_error", conversationId: req.conversationId ?? null };
  if (json.data.failsafe) return { kind: "failsafe", reason: json.data.failsafe, conversationId: json.data.conversationId };
  if (json.data.handoff) return { kind: "handoff", conversationId: json.data.conversationId };
  return { kind: "failsafe", reason: "ai_error", conversationId: json.data.conversationId };
}

/** Triage after each message. null when it failed: the screen then offers a person anyway. */
export async function triage(conversationId: string): Promise<TriageResponse | null> {
  try {
    const res = await fetch("/api/ai/triage", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ conversationId }),
      signal: AbortSignal.timeout(CLIENT_TIMEOUT_MS),
    });
    const parsed = TriageResponseSchema.safeParse(await res.json());
    return res.ok && parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** "Request a person" with exactly what she chose to share (rules 7, 8). */
export async function requestPerson(conversationId: string | null, shared: SharedChoices): Promise<HandoffResponse | null> {
  try {
    const res = await fetch("/api/chat/handoff", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        conversationId: conversationId ?? undefined,
        shared,
      }),
    });
    const parsed = HandoffResponseSchema.safeParse(await res.json());
    return res.ok && parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** One poll of the live chat (every 2 s while a person is coming or here). */
export async function pollMessages(conversationId: string, afterId: number): Promise<PollMessagesResponse> {
  const params = new URLSearchParams({ conversationId, afterId: String(afterId) });
  const res = await fetch(`/api/chat/messages?${params}`, { cache: "no-store", credentials: "same-origin" });
  if (!res.ok) throw new Error(`poll ${res.status}`);
  return PollMessagesResponseSchema.parse(await res.json());
}

/** A message to the counselor. null if it could not be sent. */
export async function sendToCounselor(conversationId: string, body: string): Promise<SendMessageResponse | null> {
  try {
    const res = await fetch("/api/chat/messages", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ conversationId, body }),
      signal: AbortSignal.timeout(15_000),
    });
    const parsed = SendMessageResponseSchema.safeParse(await res.json());
    return res.ok && parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

// "Chat with a person" on /kitchen/now opens the chat already asking for a person.
// Kept in memory only (no URL flag, nothing stored), so quick exit leaves no trace.
let personRequested = false;
export function askForPersonOnOpen() {
  personRequested = true;
}
export function takePersonRequest(): boolean {
  const value = personRequested;
  personRequested = false;
  return value;
}
