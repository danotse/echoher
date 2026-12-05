"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { quickExit, registerSensitiveState } from "@/components/safety";
import { Eyebrow, ScreenColumn } from "@/components/ui";
import { helperCheck } from "@/content";
import { helperAnswerIds, type HelperAnswer } from "@/content/schema";
import { isLocale } from "@/i18n/config";
import { useLearningOffline } from "@/lib/offline/useLearningOffline";
import { cn } from "@/lib/utils";
import { Recording } from "@/app/(survivor)/kitchen/_learning/Recording";
import { HelperResult } from "./HelperResult";
import type { HelperAnswers } from "./suggest";

const ADVANCE_MS = 350;
// She hears Amharic; the helper reads the line in their own language under it.
const spoken = helperCheck.am;

/**
 * Helper session (HelperSession.dc.html / PNG 29). Works with no connection: content is bundled,
 * answers live only in this component's memory, and "End & wipe" is the quick exit.
 */
export function HelperSession() {
  const t = useTranslations("helper.session");
  const appLocale = useLocale();
  const locale = isLocale(appLocale) ? appLocale : "am";
  const own = helperCheck[locale];
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<HelperAnswers>({});
  const [done, setDone] = useState(false);
  const advance = useRef<number | undefined>(undefined);
  const heading = useRef<HTMLHeadingElement>(null);
  useLearningOffline();

  useEffect(() => registerSensitiveState(() => {
    window.clearTimeout(advance.current);
    setAnswers({});
    setIndex(0);
    setDone(false);
  }), []);
  useEffect(() => () => window.clearTimeout(advance.current), []);
  useEffect(() => {
    if (index > 0) heading.current?.focus({ preventScroll: true });
  }, [index]);

  function answer(questionId: string, value: HelperAnswer) {
    setAnswers((current) => ({ ...current, [questionId]: value }));
    window.clearTimeout(advance.current);
    advance.current = window.setTimeout(() => {
      window.scrollTo(0, 0);
      if (index < spoken.questions.length - 1) setIndex(index + 1);
      else setDone(true);
    }, ADVANCE_MS);
  }

  function restart() {
    setAnswers({});
    setIndex(0);
    setDone(false);
    window.scrollTo(0, 0);
  }

  const question = spoken.questions[index];
  const chosen = answers[question.id];

  return (
    <ScreenColumn>
      <div className="flex items-center justify-between gap-3">
        <p className="flex min-h-10 items-center gap-2 rounded-full bg-green-soft px-4 py-1 text-sm font-semibold text-green">
          <span aria-hidden className="size-2 rounded-full bg-green-dot" />
          {t("offline")}
        </p>
        <button
          type="button"
          onClick={quickExit}
          className="flex h-10 shrink-0 items-center rounded-full bg-surface px-4 text-base font-semibold text-accent-ink"
        >
          {t("endWipe")}
        </button>
      </div>

      <div className="px-1.5">
        <Eyebrow tone="green">{t("eyebrow")}</Eyebrow>
        <p className="mt-1 text-[15px] text-muted">{t("hint")}</p>
      </div>

      {done ? (
        <HelperResult answers={answers} locale={locale} onRestart={restart} />
      ) : (
        <>
          <section className="rounded-[32px] bg-danger-gradient px-[22px] py-[22px] text-on-accent">
            <Eyebrow tone="on-accent">{t("question", { current: index + 1, total: spoken.questions.length })}</Eyebrow>
            <h1 ref={heading} tabIndex={-1} lang="am" className="mt-3 font-serif text-[30px] leading-[1.13] outline-none">
              {question.text}
            </h1>
            {locale !== "am" && <p className="mt-2 text-[17px]">{own.questions[index].text}</p>}
            <div className="mt-5">
              {/* key: a new question starts its own recording from the beginning. */}
              <Recording key={question.id} src={question.audio} locale="am" row={{ play: t("play"), pause: t("pause") }} />
            </div>
          </section>

          <div role="group" aria-label={t("answers")} className="flex flex-col gap-3.5">
            {helperAnswerIds.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={chosen === id}
                onClick={() => answer(question.id, id)}
                className={cn(
                  "flex min-h-[75px] flex-col justify-center rounded-card px-[22px] py-4 text-start",
                  chosen === id ? "bg-ink-card text-on-accent" : "bg-surface text-fg",
                )}
              >
                <span lang="am" className="text-[22px] font-bold leading-tight">{spoken.answers[id]}</span>
                {locale !== "am" && <span className="mt-0.5 text-base">{own.answers[id]}</span>}
              </button>
            ))}
          </div>
        </>
      )}
    </ScreenColumn>
  );
}
