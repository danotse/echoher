"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useId, useRef, useState, type ReactNode } from "react";
import { Card, Eyebrow, RoundButton } from "@/components/ui";
import { registerSensitiveState } from "@/components/safety/quick-exit";
import { useEffect } from "react";
import { situationIds, situationSchema, type Scenario } from "@/content/schema";
import { useLearningSituation } from "@/lib/local/learning";
import { toEthiopian } from "@/lib/ethiopian-date";
import { cn } from "@/lib/utils";

export const languageNames = { am: "አማርኛ", om: "Afaan Oromoo", en: "English" } as const;
export const learningHero = "rounded-[32px] bg-linear-to-br from-accent-ink via-accent-from to-accent-from/70 px-[22px] py-[22px] text-on-accent";
export const nextLink = "flex min-h-[50px] items-center justify-center rounded-full bg-accent-gradient px-4 text-center text-sm font-semibold text-on-accent";

export function LearningBack({ href, onBack, orange = false }: { href: string; onBack?: () => void; orange?: boolean }) {
  const common = useTranslations("common");
  const taste = useTranslations("taste");
  const className = cn("flex size-11 shrink-0 items-center justify-center rounded-full text-xl", orange ? "bg-surface/25 text-on-accent" : "bg-surface text-fg");
  return onBack
    ? <RoundButton onClick={onBack} className={className} aria-label={taste("backScenario")}><span aria-hidden>←</span></RoundButton>
    : <Link href={href} className={className} aria-label={common("back")}><span aria-hidden>←</span></Link>;
}

export function SituationPicker() {
  const t = useTranslations("basics");
  const id = useId();
  const { situation, selectSituation } = useLearningSituation();
  const [failed, setFailed] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-semibold">{t("situationPrompt")}</label>
      <select
        id={id}
        value={situation ?? ""}
        className="min-h-11 w-full rounded-full border border-border bg-surface px-4 text-sm text-fg"
        onChange={(event) => {
          setFailed(false);
          const choice = situationSchema.safeParse(event.target.value);
          void selectSituation(choice.success ? choice.data : null).catch(() => setFailed(true));
        }}
      >
        <option value="">{t("allSituations")}</option>
        {situationIds.map((tag) => <option key={tag} value={tag}>{t(`situations.${tag}`)}</option>)}
      </select>
      {failed && <p role="status" className="text-sm text-muted">{t("saveError")}</p>}
    </div>
  );
}

export function ReviewNote({ review }: { review: Scenario["review"] }) {
  const t = useTranslations("basics");
  const [year, month, day] = review?.reviewedAt.split("-").map(Number) ?? [];
  const date = review ? toEthiopian({ year, month, day }) : null;
  const dateLabel = date ? `${date.day}/${date.month}/${date.year}` : "";
  return <p className="mt-3 text-xs text-muted">{t("disclaimer")} {review ? t("reviewed", { reviewer: review.reviewer, date: dateLabel }) : t("reviewPending")}</p>;
}

export function ScenarioChoices({ scenario, frame, onAnswer }: {
  scenario: Scenario; frame?: (choices: ReactNode) => ReactNode; onAnswer?: () => void;
}) {
  const t = useTranslations("taste");
  const [choice, setChoice] = useState<number | null>(null);
  const result = useRef<HTMLDivElement>(null);

  useEffect(() => registerSensitiveState(() => setChoice(null)), []);
  useEffect(() => {
    if (choice !== null) result.current?.focus({ preventScroll: true });
  }, [choice]);

  const choices = (
      <div className="grid gap-2">
        {scenario.choices.map((option, index) => (
          <button key={option.label} type="button" aria-pressed={choice === index}
            onClick={() => { setChoice(index); onAnswer?.(); }}
            className={cn("min-h-[50px] rounded-full px-5 py-2 text-start text-sm font-medium",
              frame
                ? choice === index || (choice === null && index === 0) ? "bg-surface font-semibold text-accent-ink" : "bg-surface/25 text-on-accent"
                : choice === index ? "bg-accent-soft font-semibold text-accent-ink" : "bg-sunken text-fg")}
          >
            {option.label}
          </button>
        ))}
      </div>
  );
  return (
    <>
      {frame ? frame(choices) : choices}
      {choice !== null && (
        <Card glow="purple" className="mt-3.5">
          <div ref={result} tabIndex={-1}>
            <Eyebrow tone="purple">{t("thisHasAName")}</Eyebrow>
            <p className="mt-1 font-serif text-2xl leading-tight text-fg">{scenario.resultTitle}</p>
            <p className="mt-2 text-sm leading-relaxed text-muted-strong">{scenario.choices[choice].feedback}</p>
            <ReviewNote review={scenario.review} />
          </div>
        </Card>
      )}
    </>
  );
}
