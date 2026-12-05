"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { CrisisCard } from "@/components/safety";
import { Button, Card, Eyebrow } from "@/components/ui";
import { helperCheck } from "@/content";
import type { Locale } from "@/i18n/config";
import { HelperReferral } from "./HelperReferral";
import { suggest, type HelperAnswers } from "./suggest";

/**
 * End of the helper session: what her answers suggest, 7711, and an optional referral card.
 * TODO(design): no frame for this screen; built from the Check result card, CrisisCard and the
 * referral card rows.
 */
export function HelperResult({ answers, locale, onRestart }: {
  answers: HelperAnswers;
  locale: Locale;
  onRestart: () => void;
}) {
  const t = useTranslations("helper.result");
  const r = useTranslations("helper.referral");
  const content = helperCheck[locale];
  const { level, signs } = suggest(content.questions, answers);
  const signLabels = content.questions.filter((q) => signs.includes(q.id)).map((q) => q.sign);
  const [referral, setReferral] = useState(false);
  const heading = useRef<HTMLDivElement>(null);

  useEffect(() => heading.current?.focus({ preventScroll: true }), []);

  return (
    <>
      <Card glow="purple">
        <div ref={heading} tabIndex={-1} className="outline-none">
          <Eyebrow tone="purple">{t("eyebrow")}</Eyebrow>
          <h1 className="mt-1 font-serif text-2xl leading-tight text-fg">{t(`${level}.title`)}</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-muted-strong">{t(`${level}.body`)}</p>
        </div>
        {signLabels.length > 0 && (
          <>
            <p className="mt-4 text-sm font-semibold text-fg">{t("signs")}</p>
            <ul className="mt-1.5 flex flex-col gap-1 text-[15px] text-muted-strong">
              {signLabels.map((label) => (
                <li key={label} className="flex items-center gap-2">
                  <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-accent" />
                  {label}
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="mt-3 text-xs text-muted">{t("note")}</p>
      </Card>

      <h2 className="mt-2 px-1.5 font-serif text-[22px] leading-tight text-fg">{t("call")}</h2>
      <CrisisCard />

      {referral
        ? <HelperReferral signs={signLabels} locale={locale} />
        : <Button variant="outline" onClick={() => setReferral(true)}>{r("open")}</Button>}

      <button type="button" onClick={onRestart} className="mt-1 min-h-11 text-[15px] font-semibold text-accent-ink">
        {t("again")}
      </button>
    </>
  );
}
