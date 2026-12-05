"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Card, Eyebrow, ScreenColumn } from "@/components/ui";
import { getLesson, getScenario, listLessons } from "@/content";
import { isLocale, locales, type Locale } from "@/i18n/config";
import { useLearningSituation, useLessonProgress, updateProgress } from "@/lib/local/learning";
import { useLearningOffline } from "@/lib/offline/useLearningOffline";
import { cn } from "@/lib/utils";
import { languageNames, LearningBack, learningHero, ReviewNote, ScenarioChoices } from "../../_learning/controls";
import { Recording } from "../../_learning/Recording";

export function LessonPlayer({ id }: { id: string }) {
  const t = useTranslations("basics");
  const defaultLocale = useLocale();
  const [locale, setLocale] = useState<Locale>(isLocale(defaultLocale) ? defaultLocale : "am");
  const [saveError, setSaveError] = useState(false);
  const { encryption } = useLessonProgress();
  const { situation } = useLearningSituation();
  useLearningOffline();

  useEffect(() => {
    if (!encryption) return;
    let active = true;
    void updateProgress(encryption, id, "started").catch(() => { if (active) setSaveError(true); });
    return () => { active = false; };
  }, [encryption, id]);

  const lesson = getLesson(id, locale);
  if (!lesson) return null;

  const filtered = listLessons(locale, situation);
  const sequence = filtered.some((item) => item.id === id) ? filtered : listLessons(locale);
  const index = sequence.findIndex((item) => item.id === id);
  const next = sequence[index + 1];
  const altLocale = locale === "am" ? "en" : "am";
  const translation = getLesson(id, altLocale);
  const questions = lesson.scenarioIds.map((scenarioId) => getScenario(scenarioId, locale));
  const question = questions.find((item) => situation && item?.situations.includes(situation)) ?? questions[0];

  function complete() {
    if (!encryption) return;
    setSaveError(false);
    void updateProgress(encryption, id, "done").catch(() => setSaveError(true));
  }

  return (
    <ScreenColumn>
      <section className={learningHero}>
        <LearningBack href="/kitchen/basics" orange />
        <Eyebrow className="mt-4 text-on-accent">{t("lessonCount", { current: index + 1, total: sequence.length })}</Eyebrow>
        <h1 lang={locale} className="mt-2 font-serif text-[34px] leading-[1.06]">{lesson.title}</h1>
        {translation && <p lang={altLocale} className="mt-3 font-serif text-lg">{translation.title}</p>}
        <Recording key={locale} src={lesson.audio} locale={locale} />
      </section>

      <Card>
        <div role="group" aria-label={t("language")} className="flex flex-wrap gap-1.5">
          {locales.map((language) => (
            <button type="button" key={language} lang={language} aria-pressed={language === locale} onClick={() => setLocale(language)}
              className={cn("min-h-11 rounded-full border px-3.5 text-sm font-semibold",
                locale === language ? "border-fg bg-fg text-on-accent" : "border-border bg-hero text-fg")}>
              {languageNames[language]}
            </button>
          ))}
        </div>
        <div className="mt-4" lang={locale}>
          <p className="font-serif text-lg leading-relaxed">{lesson.summary}</p>
          {lesson.sections.map(({ heading, body }) => (
            <section key={heading} className="mt-3">
              <h2 className="font-serif text-lg font-semibold">{heading}</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-strong">{body}</p>
            </section>
          ))}
        </div>
        <ReviewNote review={lesson.review} />
      </Card>

      {question && (
        <Card key={`${locale}:${question.id}`}>
          <Eyebrow>{t("question")}</Eyebrow>
          <p lang={locale} className="my-3 font-serif text-xl leading-tight">{question.prompt}</p>
          <div className="mb-3">
            <Recording src={question.audio} locale={locale} compact />
          </div>
          <div lang={locale}>
            <ScenarioChoices scenario={question} onAnswer={complete} />
          </div>
        </Card>
      )}
      {saveError && <p role="status" className="text-sm text-muted">{t("saveError")}</p>}
      <Link href={next ? `/kitchen/basics/${next.id}` : "/kitchen/basics"}
        className="mt-auto flex min-h-[64px] items-center justify-between gap-4 rounded-card bg-surface px-[18px] py-3">
        <span>
          {next && <span className="block text-xs text-muted">{t("upNext")}</span>}
          <span lang={next ? locale : undefined} className="font-serif text-xl leading-tight">{next?.title ?? t("finish")}</span>
        </span>
        <span aria-hidden className="text-2xl text-accent-ink">→</span>
      </Link>
    </ScreenColumn>
  );
}
