"use client";

import Link from "next/link";
import { onlineManager } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState, useSyncExternalStore } from "react";
import { SimulatedBadge } from "@/components/safety";
import { Card, ScreenColumn } from "@/components/ui";
import { getJourney } from "@/content";
import { journeyIds, type JourneyId } from "@/content/schema";
import { isLocale } from "@/i18n/config";
import type { ReferralStatus } from "@/lib/contracts";
import { useLearningSituation } from "@/lib/local/learning";
import { useReferralStatus } from "@/lib/local/useReferralStatus";
import { useLearningOffline } from "@/lib/offline/useLearningOffline";
import { cn } from "@/lib/utils";
import { nextLink } from "../_learning/controls";
import { ChoicePill, GuideNote, SupportHeading, useSupportDate } from "../_support/ui";
import { ReferralViewHistory, ReferralViews } from "../_support/ReferralViews";

const subscribeOnline = (listener: () => void) => onlineManager.subscribe(listener);
const activeStep: Partial<Record<ReferralStatus, number>> = {
  proposed: 1,
  sent: 2,
  accepted: 3,
  meeting_booked: 4,
  completed: 5,
};

export function JourneyScreen() {
  const locale = useLocale();
  const lang = isLocale(locale) ? locale : "am";
  const { situation } = useLearningSituation();
  const [showAll, setShowAll] = useState(false);
  const [selected, setSelected] = useState<JourneyId>("legal");
  useLearningOffline();

  const available = journeyIds.filter((id) => !situation || showAll || getJourney(id, lang)?.situations.includes(situation));
  const current = available.includes(selected) ? selected : available[0];
  const content = getJourney(current, lang);
  const t = useTranslations("steps");

  return (
    <ScreenColumn>
      <SupportHeading eyebrow={t("eyebrow")} title={content?.title ?? t("title")} tone="purple" />
      <div role="group" aria-label={t("tabs")} className="flex gap-2 overflow-x-auto p-0.5 md:flex-wrap md:overflow-visible">
        {available.map((id) => (
          <ChoicePill key={id} selected={current === id} onClick={() => setSelected(id)}>{t(`paths.${id}`)}</ChoicePill>
        ))}
        {situation && <ChoicePill selected={showAll} onClick={() => setShowAll(!showAll)}>{t("showAll")}</ChoicePill>}
      </div>
      {content && <JourneyTimeline key={current} journey={current} content={content} />}
    </ScreenColumn>
  );
}

function JourneyTimeline({ journey, content }: { journey: JourneyId; content: NonNullable<ReturnType<typeof getJourney>> }) {
  const t = useTranslations("steps");
  const { status, referralId, checkedAt, stale } = useReferralStatus(journey);
  const online = useSyncExternalStore(subscribeOnline, () => onlineManager.isOnline(), () => false);
  const formatDate = useSupportDate();
  const current = status ? activeStep[status] : undefined;
  const canReview = online && status === "proposed" && !stale;
  const statusLabel = status && t(status);

  return (
    <>
      <Card className="rounded-[26px] p-5">
        <ol>
          {content.steps.map((step, index) => {
            const done = current !== undefined && index < current;
            const here = index === current;
            return (
              <li key={step.title} aria-current={here ? "step" : undefined} className="relative flex gap-3.5 pb-5 last:pb-0">
                {index < content.steps.length - 1 && (
                  <span aria-hidden className={cn("absolute left-[15px] top-8 h-[calc(100%-26px)] w-0.5", done ? "bg-green" : "bg-border")} />
                )}
                <span aria-hidden className={cn("z-10 grid size-8 shrink-0 place-items-center rounded-full border-2 font-serif text-[19px]",
                  done ? "border-green bg-green text-on-accent" : here ? "border-accent bg-accent text-on-accent" : "border-border-soft bg-surface text-muted")}>
                  {done ? "✓" : index + 1}
                </span>
                <div className="min-w-0">
                  {done && <span className="sr-only">{t("done")}</span>}
                  {here && <span className="mb-1 inline-block rounded-full bg-accent-soft px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-accent-ink">{t("here")}</span>}
                  <h2 className="text-base font-semibold leading-tight">{step.title}</h2>
                  <p className="mt-1 text-sm leading-relaxed text-muted-strong">{step.whatMayHappen}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </Card>
      <div className="px-1 text-sm text-muted" aria-live="polite">
        {statusLabel && <p className="flex flex-wrap items-center gap-2 text-fg">
          {statusLabel}{status === "meeting_booked" && <SimulatedBadge />}
        </p>}
        {checkedAt
          ? <p>{t(stale || !online ? "stale" : "updated", { date: formatDate(checkedAt) })}</p>
          : <p>{t("unavailable")}</p>}
        {(!online || stale) && <Link href="/kitchen/now" className="inline-flex min-h-11 items-center font-semibold text-accent-ink">{t("emergency")}</Link>}
      </div>
      {referralId && <ReferralViews key={referralId} referralId={referralId} />}
      <ReferralViewHistory current={referralId} />
      <GuideNote review={content.review} />
      <Link href={canReview ? "/kitchen/share/card" : "/kitchen/places"}
        prefetch={canReview ? false : undefined} className={nextLink}>
        {t(canReview ? "review" : "find")}
      </Link>
    </>
  );
}
