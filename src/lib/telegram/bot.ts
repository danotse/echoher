import "server-only";
import { Bot, InlineKeyboard } from "grammy";
import amCommon from "@/messages/am/common.json";
import amTelegram from "@/messages/am/telegram.json";
import enTelegram from "@/messages/en/telegram.json";
import omTelegram from "@/messages/om/telegram.json";
import { ethiopianDayOf } from "@/lib/ethiopian-date";

// The "Ken Calendar" bot. It only shows today's Ethiopian date and a button that opens the
// same app as a Telegram Mini App. Stateless: no chat id, user id or message is stored or logged.

type BotText = { today: string; open: string };
const TEXT: Record<"am" | "om" | "en", BotText | undefined> = {
  am: (amTelegram as { bot?: BotText }).bot,
  om: (omTelegram as { bot?: BotText }).bot,
  en: (enTelegram as { bot?: BotText }).bot,
};
// The design writes the month in Ge'ez letters in every language ("Today is ኅዳር 20, 2019").
const MONTHS = amCommon.calendar.months;

function pick(languageCode: string | undefined): { text: BotText; months: string[] } {
  const lang = languageCode?.startsWith("en") ? "en" : languageCode?.startsWith("om") ? "om" : "am";
  const text = TEXT[lang] ?? TEXT.am ?? TEXT.en;
  if (!text) throw new Error("telegram bot strings missing");
  return { text, months: MONTHS };
}

/** The app's public https address, which Telegram opens as the Mini App. */
export function appUrl(): string | null {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const url = host ? `https://${host}` : process.env.BETTER_AUTH_URL;
  return url?.startsWith("https://") ? url.replace(/\/$/, "") : null;
}

let bot: Bot | null = null;

export function getBot(token: string): Bot {
  if (bot) return bot;
  const b = new Bot(token);

  b.on("message", async (ctx) => {
    // Her message leaves nothing in the chat: bots may delete incoming messages in private chats.
    if (ctx.chat.type === "private") await ctx.deleteMessage().catch(() => {});
    if (ctx.chat.type !== "private") return;

    const { text, months } = pick(ctx.from?.language_code);
    const today = ethiopianDayOf(new Date());
    const date = `${months[today.month - 1]} ${today.day}, ${today.year}`;
    const url = appUrl();
    const keyboard = url ? new InlineKeyboard().webApp(text.open, `${url}/telegram`) : undefined;
    await ctx.reply(text.today.replace("{date}", date), keyboard ? { reply_markup: keyboard } : {});
  });

  // Never let an error (and the update in it) reach the logs.
  b.catch(() => {});
  bot = b;
  return b;
}
