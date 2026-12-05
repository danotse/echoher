"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Card, ScreenColumn, ScreenFooter } from "@/components/ui";
import { useLearningOffline } from "@/lib/offline/useLearningOffline";
import { PrivateHeading } from "@/app/(survivor)/kitchen/_private/ui";

const STEPS = ["private", "play", "call"] as const;

/** Helper mode (Helper.dc.html / PNG 18): three steps, then a private, offline session. */
export function HelperIntro() {
  const t = useTranslations("helper.intro");
  // Registers the offline worker so the session works with no connection later.
  useLearningOffline();

  return (
    <ScreenColumn>
      <PrivateHeading eyebrow={t("eyebrow")} title={t("title")} tone="green" />

      <Card aria-label={t("stepsLabel")} className="py-2">
        <ol>
          {STEPS.map((step, index) => (
            <li key={step} className="flex gap-4 border-b border-line py-4 last:border-b-0">
              <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft font-serif text-xl text-accent-ink">
                {index + 1}
              </span>
              <div className="min-w-0">
                {/* NOTE(design-conflict): the design says "Away from her husband and family";
                    EchoHer never assumes a husband, so the copy names no one. */}
                <p className="text-base font-semibold text-fg">{t(`steps.${step}.title`)}</p>
                <p className="mt-0.5 text-[15px] leading-relaxed text-muted">{t(`steps.${step}.body`)}</p>
              </div>
            </li>
          ))}
        </ol>
      </Card>

      <Card>
        <p className="flex items-center gap-3 text-base leading-relaxed text-fg">
          <span aria-hidden className="size-2 shrink-0 rounded-full bg-green-dot" />
          {t("notice")}
        </p>
      </Card>

      <ScreenFooter>
        <Link
          href="/helper/session"
          className="flex min-h-[52px] w-full items-center justify-center rounded-full bg-accent-gradient px-6 text-base font-semibold text-on-accent"
        >
          {t("start")}
        </Link>
      </ScreenFooter>
    </ScreenColumn>
  );
}
