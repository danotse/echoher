import { NextResponse } from "next/server";
import {
  PollMessagesQuerySchema,
  SendMessageRequestSchema,
  type PollMessagesResponse,
  type SendMessageResponse,
} from "@/lib/contracts";
import { checkFailsafe } from "@/lib/ai/failsafe";
import { stripIdentifiers } from "@/lib/ai/strip";
import {
  addMessage,
  counselorInitial,
  markUrgent,
  messagesAfter,
  openConversation,
  survivorSession,
  toChatMessage,
} from "@/lib/chat/server";
import { allow } from "@/lib/rate-limit";

// Her side of the live counselor chat. She polls every 2 s (TanStack Query) and writes to the
// counselor here; the AI is not involved once a person is coming.

const unauthorized = () => NextResponse.json({ error: "unauthorized", showCrisisCard: false }, { status: 401 });

export async function GET(request: Request) {
  const session = await survivorSession(request.headers);
  if (!session) return unauthorized();
  const url = new URL(request.url);
  const query = PollMessagesQuerySchema.safeParse({
    conversationId: url.searchParams.get("conversationId"),
    afterId: url.searchParams.get("afterId") ?? 0,
  });
  if (!query.success) return NextResponse.json({ error: "bad_request", showCrisisCard: false }, { status: 400 });
  const convo = await openConversation(session.user.id, query.data.conversationId);
  if (!convo) return NextResponse.json({ error: "not_found", showCrisisCard: false }, { status: 404 });

  const body: PollMessagesResponse = {
    messages: (await messagesAfter(convo.id, query.data.afterId)).map(toChatMessage),
    status: convo.status,
    counselorInitial: await counselorInitial(convo),
  };
  return NextResponse.json(body, { headers: { "cache-control": "no-store" } });
}

export async function POST(request: Request) {
  const session = await survivorSession(request.headers);
  if (!session) return unauthorized();
  if (!(await allow("chat-send-user", session.user.id, 30, "5 m"))) {
    return NextResponse.json({ error: "rate_limited", showCrisisCard: false }, { status: 429 });
  }
  const parsed = SendMessageRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad_request", showCrisisCard: false }, { status: 400 });
  const convo = await openConversation(session.user.id, parsed.data.conversationId);
  if (!convo || convo.status === "closed") {
    return NextResponse.json({ error: "not_found", showCrisisCard: false }, { status: 404 });
  }

  const row = await addMessage(convo.id, "survivor", stripIdentifiers(parsed.data.body));
  // The fail-safe still runs with a person in the chat: she sees the numbers, the counselor sees urgent.
  const crisis = checkFailsafe(parsed.data.body).hit;
  if (crisis) await markUrgent(convo.id);
  return NextResponse.json({ message: toChatMessage(row), crisis } satisfies SendMessageResponse);
}
