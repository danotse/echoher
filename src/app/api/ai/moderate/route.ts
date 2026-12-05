import { NextResponse } from "next/server";
import { ModerateRequestSchema } from "@/lib/contracts";
import { AiUnavailableError } from "@/lib/ai/models";
import type { Moderation } from "@/lib/ai/schemas";
import { moderateComment } from "@/lib/ai/tasks";
import { allow, clientAddress } from "@/lib/rate-limit";

// Comment moderation: allow | block with a reason. Fails closed.
export const maxDuration = 30;

export async function POST(request: Request) {
  if (!(await allow("ai-moderate-addr", clientAddress(request.headers), 30, "10 m"))) {
    return NextResponse.json({ error: "rate_limited", showCrisisCard: false }, { status: 429 });
  }
  const parsed = ModerateRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad_request", showCrisisCard: false }, { status: 400 });
  try {
    return NextResponse.json(await moderateComment(parsed.data.text, parsed.data.locale));
  } catch (error) {
    if (!(error instanceof AiUnavailableError)) throw error;
    return NextResponse.json({ decision: "block", reason: "Moderation is unavailable right now." } satisfies Moderation);
  }
}
