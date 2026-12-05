// Registers the bot's webhook and the chat menu button. Run once after deploying:
//   pnpm tsx --env-file-if-exists=.env.local --env-file-if-exists=.env scripts/telegram-setup.ts https://<your-app>
// Telegram will then send every update to <app>/api/telegram/webhook with our secret token.
import { createHmac } from "node:crypto";

async function main() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const base = process.argv[2]?.replace(/\/$/, "");
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN is not set");
  if (!base?.startsWith("https://")) throw new Error("Pass the app's https URL, e.g. https://example.vercel.app");
  const secret = createHmac("sha256", "ken-webhook").update(token).digest("hex");
  const api = (method: string, body: unknown) =>
    fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }).then((r) => r.json() as Promise<{ ok: boolean; description?: string }>);

  console.log("setWebhook", await api("setWebhook", {
    url: `${base}/api/telegram/webhook`,
    secret_token: secret,
    allowed_updates: ["message"],
    drop_pending_updates: true,
  }));
  console.log("setChatMenuButton", await api("setChatMenuButton", {
    menu_button: { type: "web_app", text: "Calendar", web_app: { url: `${base}/telegram` } },
  }));
  console.log("setMyName", await api("setMyName", { name: "Ken Calendar" }));
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "failed");
  process.exit(1);
});
