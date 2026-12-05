"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Card, CheckCircle, ScreenColumn } from "@/components/ui";
import am from "@/content/am/plan.json";
import en from "@/content/en/plan.json";
import om from "@/content/om/plan.json";
import { isLocale } from "@/i18n/config";
import { planModes, planSchema, type PlanMode } from "@/lib/local/private-tools";
import { usePrivateValue } from "@/lib/local/private-value";
import { cn } from "@/lib/utils";
import { PrivateHeading } from "../_private/ui";
import { OfflineBootstrap } from "../_support/ui";

const copy = { am, en, om };
const empty = { staying: [], leaving: [] };

export function PlanScreen() {
  const t = useTranslations("plan");
  const locale = useLocale();
  const content = copy[isLocale(locale) ? locale : "am"];
  const plan = usePrivateValue("e", planSchema);
  const [mode, setMode] = useState<PlanMode>("staying");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const complete = plan.value?.[mode] ?? [];
  const rows = content[mode];

  async function toggle(step: number) {
    if (!plan.ready || busy) return;
    setBusy(true);
    setFailed(false);
    try {
      await plan.update((saved) => {
        const previous = saved ?? empty;
        const current = previous[mode];
        return { ...previous, [mode]: current.includes(step) ? current.filter((item) => item !== step) : [...current, step] };
      });
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScreenColumn>
      <OfflineBootstrap />
      <PrivateHeading eyebrow={t("title")} title={t("headline")} tone="green">
        <div role="group" aria-label={t("choose")} className="mt-5 grid grid-cols-2 rounded-full bg-sunken p-1">
          {planModes.map((item) => (
            <button key={item} type="button" aria-pressed={mode === item} onClick={() => setMode(item)}
              className={cn("min-h-11 rounded-full px-3 text-sm font-semibold", mode === item ? "bg-surface text-accent-ink" : "text-muted-strong")}>
              {t(item)}
            </button>
          ))}
        </div>
      </PrivateHeading>
      <Card className="py-3">
        <ul className="divide-y divide-line">
          {rows.map((label, index) => (
            <li key={label}>
              <button type="button" disabled={!plan.ready || busy} aria-pressed={complete.includes(index)}
                onClick={() => void toggle(index)}
                className="flex min-h-14 w-full items-center gap-3 py-3 text-start text-[15px] leading-relaxed disabled:cursor-wait">
                <CheckCircle checked={complete.includes(index)} />{label}
              </button>
            </li>
          ))}
        </ul>
      </Card>
      <p role="status" className="px-2 text-sm text-muted">
        {failed || plan.failed ? t("error") : plan.ready ? t("saved", { count: complete.length, total: rows.length }) : t("loading")}
      </p>
      <p className="px-2 text-xs text-muted">{t("guidance")}</p>
      <Link href="/kitchen/now" className="mx-2 flex min-h-11 items-center text-sm font-semibold text-accent-ink">{t("help")}</Link>
    </ScreenColumn>
  );
}
