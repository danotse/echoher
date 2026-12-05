"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { SimulatedBadge } from "@/components/safety";
import { registerSensitiveState } from "@/components/safety/quick-exit";
import { Card, Eyebrow, ScreenColumn } from "@/components/ui";
import amCommon from "@/messages/am/common.json";
import { ethiopianDayOf } from "@/lib/ethiopian-date";
import { postEvent, takeInitData } from "@/lib/telegram/webapp";

type Mode = "checking" | "telegram" | "invalid" | "preview";

/**
 * Telegram Mini App entry (Telegram.dc.html). Inside Telegram the Ken Calendar bot opens this
 * page: initData is checked on the server and she gets the same anonymous session as on the
 * web. Opened in a normal browser, it shows the design as a clickable preview.
 * NOTE(design-conflict): the design says "This chat auto-deletes" and "messages auto-delete". The
 * bot deletes her messages as they arrive, but its own calendar message stays, so the copy (privacy
 * line and chat sub-line) says exactly that.
 */
export function TelegramScreen() {
  const t = useTranslations("telegram");
  const [mode, setMode] = useState<Mode>("checking");

  useEffect(() => {
    const initData = takeInitData();
    if (!initData) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time launch check
      setMode("preview");
      return;
    }
    postEvent("web_app_ready");
    postEvent("web_app_expand");
    // Quick exit inside Telegram also closes the Mini App.
    const unregister = registerSensitiveState(() => postEvent("web_app_close"));
    fetch("/api/telegram/session", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ initData }),
      signal: AbortSignal.timeout(10_000),
    })
      .then((res) => setMode(res.ok ? "telegram" : "invalid"))
      .catch(() => setMode("invalid"));
    return unregister;
  }, []);

  if (mode === "checking") {
    return (
      <ScreenColumn>
        <p role="status" className="mt-20 text-center text-base text-muted">
          {t("opening")}
        </p>
      </ScreenColumn>
    );
  }
  if (mode === "preview") return <Preview />;
  return (
    <ScreenColumn className="pt-4">
      <ExitTop value="16px" />
      <MiniApp notice={mode === "invalid" ? t("invalid") : null} />
    </ScreenColumn>
  );
}

/** Lines the shared Exit pill up with the "Ken · mini app" row. */
function ExitTop({ value }: { value: string }) {
  useEffect(() => {
    document.documentElement.style.setProperty("--exit-top", value);
    return () => {
      document.documentElement.style.removeProperty("--exit-top");
    };
  }, [value]);
  return null;
}

function MiniApp({ notice }: { notice: string | null }) {
  const t = useTranslations("telegram");
  const home = useTranslations("home");
  return (
    <>
      <p className="flex min-h-10 items-center px-0.5 text-[15px] text-muted">{t("miniApp")}</p>
      <Card tone="hero" className="flex flex-col items-center pb-5 pt-5 text-center">
        <ThreeRings />
        <h1 className="mt-3 font-serif text-5xl leading-none text-fg">{home("greeting")}</h1>
        <p lang="am" className="mt-1.5 font-ethiopic text-[22px] leading-none text-accent-ink">
          {home("subtitle")}
        </p>
      </Card>
      <div className="grid grid-cols-2 gap-2.5">
        <Tile href="/kitchen/taste" eyebrow={home("tiles.recognize")} title={home("tiles.recognizeTitle")} tone="accent-ink" />
        <Tile href="/kitchen/ask" eyebrow={home("tiles.share")} title={home("tiles.shareTitle")} tone="purple" />
      </div>
      {notice ? (
        <p role="status" className="px-2 text-[15px] text-muted">
          {notice}
        </p>
      ) : null}
      <div className="mt-auto pt-6">
        <Card className="flex items-center gap-3 py-4">
          <LockIcon />
          <p className="text-[15px] leading-snug text-fg">{t("privacy")}</p>
        </Card>
      </div>
    </>
  );
}

function Tile({ href, eyebrow, title, tone }: { href: string; eyebrow: string; title: string; tone: "accent-ink" | "purple" }) {
  return (
    <Link href={href} className="block">
      <Card as="div" className="px-4 py-2.5">
        <Eyebrow tone={tone}>{eyebrow}</Eyebrow>
        <p className="font-serif text-[22px] leading-tight text-fg">{title}</p>
      </Card>
    </Link>
  );
}

/** The three-ring mark of the Mini App design (84 / 60 / 38 px and an 18 px dot). */
function ThreeRings() {
  return (
    <span aria-hidden className="flex size-[84px] items-center justify-center rounded-full bg-ring-1">
      <span className="flex size-[60px] items-center justify-center rounded-full bg-ring-2">
        <span className="flex size-[38px] items-center justify-center rounded-full bg-ring-3">
          <span className="size-[18px] rounded-full bg-accent" />
        </span>
      </span>
    </span>
  );
}

function LockIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-4 shrink-0 text-green" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="5" y="11" width="14" height="9" rx="2.5" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

/** The whole design, bot chat included, for a normal browser (judges, demo). */
function Preview() {
  const t = useTranslations("telegram");
  const common = useTranslations("common");
  // Ge'ez month names in every language, as in the design and the bot ("Today is ኅዳር 20, 2019").
  const months = amCommon.calendar.months;
  const [today] = useState(() => ethiopianDayOf(new Date()));
  const date = `${months[today.month - 1]} ${today.day}, ${today.year}`;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col md:max-w-[720px]">
      {/* Bot chat header, as Telegram shows it. The shared Exit pill stays at its usual place
          (top right) here: in the design it sits in the sheet, whose position depends on the bubble. */}
      <header className="flex items-center gap-2.5 bg-surface py-4 pl-2 pr-4">
        <Link href="/" aria-label={common("back")} className="flex h-11 w-9 items-center justify-center text-xl text-fg">
          <span aria-hidden>←</span>
        </Link>
        <span aria-hidden className="flex size-10 items-center justify-center rounded-full bg-ink-card font-ethiopic text-base text-surface">
          ቀ
        </span>
        <div className="min-w-0">
          <p className="text-lg font-semibold leading-tight text-fg">{t("chatName")}</p>
          <p className="text-[15px] text-muted">{t("chatSub")}</p>
        </div>
      </header>
      <div className="flex flex-1 flex-col bg-line-strong">
        <div className="px-4 pb-12 pt-4">
          <p className="max-w-[82%] rounded-tile bg-surface px-4 py-3 text-base leading-snug text-fg">{t("today", { date })}</p>
        </div>
      <div className="flex flex-1 flex-col rounded-t-card bg-bg">
        <span aria-hidden className="mx-auto mt-3 h-1 w-10 rounded-full bg-border-soft" />
        <ScreenColumn className="pt-4">
          <div className="flex items-center gap-2 px-2">
            <SimulatedBadge />
            <p className="text-[15px] text-muted">{t("demo")}</p>
          </div>
          <MiniApp notice={null} />
        </ScreenColumn>
      </div>
      </div>
    </div>
  );
}
