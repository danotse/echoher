import { NextResponse } from "next/server";
import { CleanStoryRequestSchema } from "@/lib/contracts";
import { AiUnavailableError } from "@/lib/ai/models";
import { cleanStory } from "@/lib/ai/tasks";
import { allow, clientAddress } from "@/lib/rate-limit";

// De-identify a story before she reviews and publishes it. Nothing is stored here.
export const maxDuration = 30;

export async function POST(request: Request) {
  if (!(await allow("ai-clean-addr", clientAddress(request.headers), 5, "10 m"))) {
    return NextResponse.json({ error: "rate_limited", showCrisisCard: false }, { status: 429 });
  }
  const parsed = CleanStoryRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad_request", showCrisisCard: false }, { status: 400 });
  try {
    return NextResponse.json(await cleanStory(parsed.data.text, parsed.data.locale));
  } catch (error) {
    if (!(error instanceof AiUnavailableError)) throw error;
    return NextResponse.json({ error: "server_error", showCrisisCard: false }, { status: 503 });
  }
}
