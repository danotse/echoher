import { webhookCallback } from "grammy";
import { getBot } from "@/lib/telegram/bot";
import { webhookSecret } from "@/lib/telegram/init-data";

// grammY webhook for the Ken Calendar bot. Telegram proves each call with the secret token we
// registered (scripts/telegram-setup.ts). Updates are handled and dropped, never stored.
export async function POST(request: Request) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return new Response(null, { status: 503 });
  const handle = webhookCallback(getBot(token), "std/http", {
    secretToken: webhookSecret(token),
    onTimeout: "return",
  });
  return handle(request);
}
