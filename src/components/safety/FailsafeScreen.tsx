"use client";

import { useTranslations } from "next-intl";
import { ScreenColumn } from "@/components/ui";
import type { FailsafeReason } from "@/lib/contracts";
import { CrisisCard } from "./CrisisCard";

export type FailsafeScreenReason = FailsafeReason | "manual";

/** Fail-safe (Failsafe.dc.html): shown on a keyword hit, an AI failure, or "I'm not safe". */
export function FailsafeScreen({
  reason,
  onBack,
  onPerson,
  personBusy = false,
}: {
  reason: FailsafeScreenReason;
  onBack: () => void;
  onPerson: () => void;
  personBusy?: boolean;
}) {
  const t = useTranslations("crisis.failsafe");
  const common = useTranslations("common");
  return (
    <ScreenColumn>
      <section className="rounded-card bg-danger-gradient p-5 pb-8 text-on-accent">
        <button
          type="button"
          onClick={onBack}
          aria-label={common("back")}
          className="flex size-10 items-center justify-center rounded-full bg-on-accent/20 text-lg"
        >
          ←
        </button>
        <p className="mt-8 text-xs font-semibold uppercase tracking-[0.14em]">{t("eyebrow")}</p>
        <h1 className="mt-3 font-serif text-[40px] leading-[1.1]">{t("heading")}</h1>
        <p className="mt-4 text-base leading-relaxed">{t(`body.${reason}`)}</p>
      </section>

      <CrisisCard />

      <div className="mt-auto grid grid-cols-2 gap-2.5 pt-6">
        <button
          type="button"
          onClick={onPerson}
          disabled={personBusy}
          className="min-h-[52px] rounded-full bg-surface px-4 text-base font-semibold text-accent-ink disabled:opacity-50"
        >
          {t("chatPerson")}
        </button>
        <button
          type="button"
          onClick={onBack}
          className="min-h-[52px] rounded-full border border-border bg-hero px-4 text-base text-fg"
        >
          {t("safeBack")}
        </button>
      </div>
    </ScreenColumn>
  );
}
