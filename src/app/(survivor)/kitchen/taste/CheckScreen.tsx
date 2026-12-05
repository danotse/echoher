"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useState, useSyncExternalStore } from "react";
import { Eyebrow, ScreenColumn } from "@/components/ui";
import { listScenarios } from "@/content";
import { isLocale } from "@/i18n/config";
import { useSpace } from "@/lib/crypto";
import { useLearningSituation } from "@/lib/local/learning";
import { useLearningOffline } from "@/lib/offline/useLearningOffline";
import { cn } from "@/lib/utils";
import { LearningBack, learningHero, nextLink, ScenarioChoices } from "../_learning/controls";
import { Recording } from "../_learning/Recording";

function observeConnection(change: () => void) {
  window.addEventListener("online", change);
  window.addEventListener("offline", change);
  return () => {
    window.removeEventListener("online", change);
    window.removeEventListener("offline", change);
  };
}

export function CheckScreen() {
  const locale = useLocale();
  const language = isLocale(locale) ? locale : "am";
  const { situation } = useLearningSituation();
  useLearningOffline();
  return <CheckSequence key={situation ?? "all"} locale={language} scenarios={listScenarios(language, situation)} situation={situation} />;
}

function CheckSequence({ locale, scenarios, situation }: {
  locale: "am" | "om" | "en";
  scenarios: ReturnType<typeof listScenarios>;
  situation: ReturnType<typeof useLearningSituation>["situation"];
}) {
  const t = useTranslations("taste");
  const labels = useTranslations("basics");
  const { settings } = useSpace();
  const [index, setIndex] = useState(0);
  const scenario = scenarios[index];
  const online = useSyncExternalStore(observeConnection, () => navigator.onLine, () => false);
  const canTalk = settings?.adult && online;
  if (!scenario) return null;

  return (
    <ScreenColumn>
      <div key={scenario.id}>
        <ScenarioChoices scenario={scenario} frame={(choices) => (
          <section className={learningHero}>
            <div className="grid grid-cols-[44px_1fr_58px] items-center gap-3">
              <LearningBack href="/kitchen" orange onBack={index > 0 ? () => setIndex(index - 1) : undefined} />
              <div className="mx-auto flex w-full max-w-36 gap-1" aria-label={t("step", { current: index + 1, total: scenarios.length })} role="img">
                {scenarios.map(({ id }, step) => <span aria-hidden key={id} className={cn("h-1 flex-1 rounded-full", step === index ? "bg-surface" : "bg-surface/40")} />)}
              </div>
            </div>
            <Eyebrow className="mt-5 text-on-accent">{t("title")} · {labels(`situations.${situation ?? scenario.situations[0]}`)}</Eyebrow>
            <h1 className="mt-3 min-h-[124px] font-serif text-[30px] leading-[1.13]">{scenario.prompt}</h1>
            <div className="mb-4 mt-5">
              <Recording src={scenario.audio} locale={locale} compact />
            </div>
            {choices}
          </section>
        )} />
      </div>
      <div className="mt-auto grid grid-cols-2 gap-2 pt-7">
        <Link href={canTalk ? "/kitchen/ask" : "/kitchen/now"}
          className="flex min-h-[50px] items-center justify-center rounded-full bg-surface px-4 text-center text-sm font-semibold text-accent-ink">
          {t(canTalk ? "talk" : "help")}
        </Link>
        {index < scenarios.length - 1
          ? <button type="button" className={nextLink} onClick={() => { setIndex(index + 1); window.scrollTo(0, 0); }}>{t("next")} <span className="ms-1" aria-hidden>→</span></button>
          : <Link href="/kitchen/basics" className={nextLink}>{t("finish")} <span className="ms-1" aria-hidden>→</span></Link>}
      </div>
    </ScreenColumn>
  );
}
