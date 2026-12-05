"use client";

import { SectionLinks } from "@/components/nav/SectionLinks";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Card, Eyebrow, ScreenColumn } from "@/components/ui";
import { getLesson, listLessons, listScenarios } from "@/content";
import { isLocale } from "@/i18n/config";
import { useLearningSituation, useLessonProgress } from "@/lib/local/learning";
import { useLearningOffline } from "@/lib/offline/useLearningOffline";
import { cn } from "@/lib/utils";
import { languageNames, LearningBack, learningHero, SituationPicker } from "../_learning/controls";

const styles = [
  { glow: "green", ink: "text-green", badge: "bg-green-soft" },
  { glow: "accent", ink: "text-accent-ink", badge: "bg-accent-soft" },
  { glow: "purple", ink: "text-purple", badge: "bg-purple-soft" },
  { glow: "slate", ink: "text-slate", badge: "bg-slate-soft" },
  { glow: undefined, ink: "text-honey-ink", badge: "bg-honey" },
] as const;

export function LessonList() {
  const t = useTranslations("basics");
  const globalLocale = useLocale();
  const locale = isLocale(globalLocale) ? globalLocale : "am";
  const { situation } = useLearningSituation();
  const { progress } = useLessonProgress();
  const offline = useLearningOffline();
  const lessons = listLessons(locale, situation);

  return (
    <ScreenColumn className="lg:grid lg:max-w-[1040px] lg:grid-cols-2 lg:content-start lg:items-start">
      <Card tone="hero" className="rounded-[32px] pb-7 lg:col-span-2">
        <LearningBack href="/kitchen" />
        <div className="mt-5 flex items-center justify-between gap-2">
          <Eyebrow>{t("eyebrow", { count: lessons.length })}</Eyebrow>
          {offline && <span className="flex items-center gap-1.5 text-xs text-green">
            <span aria-hidden className="size-2 rounded-full bg-green-dot" />{t("offline")}
          </span>}
        </div>
        <h1 className="mt-2 font-serif text-[31px] leading-[1.08]">{t("headline", { language: languageNames[locale] })}</h1>
      </Card>

      <Link href="/kitchen/taste" className={cn(learningHero, "flex items-center justify-between gap-3 rounded-tile px-[18px] py-4 lg:col-span-2")}>
        <div>
          <Eyebrow className="text-on-accent">{t("checkLabel", { count: listScenarios(locale, situation).length })}</Eyebrow>
          <span className="block font-serif text-[22px] leading-tight">{t("checkTitle")}</span>
        </div>
        <span className="text-2xl" aria-hidden>→</span>
      </Link>

      <ol className="grid gap-3.5 lg:col-span-2 lg:grid-cols-2 lg:gap-4">
        {lessons.map((lesson, index) => {
          const color = styles[listLessons(locale).findIndex(({ id }) => id === lesson.id) % styles.length];
          const otherLocale = locale === "am" ? "en" : "am";
          const translation = getLesson(lesson.id, otherLocale);
          const state = progress?.[lesson.id];
          return (
            <li key={lesson.id}>
              <Link href={`/kitchen/basics/${lesson.id}`} className="block rounded-card lg:h-full">
                <Card as="div" glow={color.glow} className="px-[18px] py-3 lg:h-full">
                  <div className="flex min-h-[68px] items-center gap-3.5">
                    <span aria-hidden className={cn("flex size-10 shrink-0 items-center justify-center rounded-full font-serif text-xl", color.ink, color.badge)}>{index + 1}</span>
                    <div className="min-w-0 flex-1">
                      <h2 lang={locale} className="font-serif text-xl leading-tight">{lesson.title}</h2>
                      {translation && <p lang={otherLocale} className={cn("mt-1 text-sm", color.ink)}>{translation.title}</p>}
                      <p className="mt-0.5 text-xs text-muted">{t("read")}</p>
                    </div>
                    {state && <span className={cn("self-start rounded-tile px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wide", state === "done" ? "bg-green-soft text-green" : "bg-accent-soft text-accent-ink")}>
                      {t(state === "done" ? "done" : "continue")}
                    </span>}
                  </div>
                </Card>
              </Link>
            </li>
          );
        })}
      </ol>
      <SituationPicker />
      <SectionLinks section="learn" />
    </ScreenColumn>
  );
}
