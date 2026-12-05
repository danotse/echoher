import { NextResponse } from "next/server";
import type { ConversationView } from "@/lib/contracts";
import { messagesAfter, openConversation, sharedFieldsOf, survivorSession, toChatMessage } from "@/lib/chat/server";

// Her current conversation, to restore the chat when she opens it again.
export async function GET(request: Request) {
  const session = await survivorSession(request.headers);
  if (!session) return NextResponse.json({ error: "unauthorized", showCrisisCard: false }, { status: 401 });
  const convo = await openConversation(session.user.id);
  const body: ConversationView = convo
    ? {
        conversationId: convo.id,
        status: convo.status,
        riskLevel: convo.riskLevel,
        messages: (await messagesAfter(convo.id)).map(toChatMessage),
        shared: sharedFieldsOf(convo),
      }
    : { conversationId: null, status: null, riskLevel: null, messages: [], shared: null };
  return NextResponse.json(body, { headers: { "cache-control": "no-store" } });
}
