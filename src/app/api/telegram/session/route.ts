import { z } from "zod";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { forwardToAuth, withCookies } from "@/lib/auth-forward";
import { allow, clientAddress } from "@/lib/rate-limit";
import { validateInitData } from "@/lib/telegram/init-data";

// Opening the app inside Telegram: check that initData really comes from our bot, then give
// her the same anonymous Better Auth session as on the web. The Telegram user in initData is
// never read, stored or logged, so nothing links her space to her Telegram account.

const BodySchema = z.object({ initData: z.string().min(1).max(4096) });
const noStore = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  if (!(await allow("telegram-session", clientAddress(request.headers), 20, "1 m"))) {
    return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429, headers: noStore });
  }
  const parsed = BodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "bad_request" }, { status: 400, headers: noStore });

  const check = validateInitData(parsed.data.initData, process.env.TELEGRAM_BOT_TOKEN);
  if (!check.ok) return NextResponse.json({ ok: false, error: "invalid" }, { status: 401, headers: noStore });

  const existing = await auth.api.getSession({ headers: request.headers }).catch(() => null);
  if (existing) return NextResponse.json({ ok: true }, { headers: noStore });

  const res = await forwardToAuth(request, "/sign-in/anonymous", {});
  if (!res.ok) return NextResponse.json({ ok: false, error: "server_error" }, { status: 502, headers: noStore });
  return withCookies(NextResponse.json({ ok: true }, { headers: noStore }), res.setCookies);
}
