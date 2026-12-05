"use client";

import { createTranslator, useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, Card, Chip, Eyebrow, ScreenColumn } from "@/components/ui";
import en from "@/content/en/mirror.json";
import am from "@/content/am/mirror.json";
import om from "@/content/om/mirror.json";
import { isLocale } from "@/i18n/config";
import { askForPersonOnOpen } from "@/lib/chat/client";
import { buildMirror } from "@/lib/local/mirror";
import { emptyVault, ratingSchema, ratingsSchema, vaultSchema, type Rating } from "@/lib/local/private-tools";
import { usePrivateValue } from "@/lib/local/private-value";
import { cn } from "@/lib/utils";
import { PrivateHeading } from "../_private/ui";
import { OfflineBootstrap, useSupportDate } from "../_support/ui";

const choices = [1, 2, 3, 4] as const;
const colors = ["bg-ring-3", "bg-accent/70", "bg-accent", "bg-accent-ink"] as const;
const templates = { am, om, en };

export function MirrorScreen() {
  const router = useRouter();
  const t = useTranslations("mirror");
  const tag = useTranslations("pantry.tags");
  const selectedLocale = useLocale();
  const locale = isLocale(selectedLocale) ? selectedLocale : "am";
  const content = createTranslator({ locale, messages: templates[locale] });
  const dateLabel = useSupportDate();
  const ratings = usePrivateValue("f", ratingsSchema);
  const vault = usePrivateValue("d", vaultSchema);
  const [today, setToday] = useState(() => new Date());
  useEffect(() => {
    const refresh = () => setToday(new Date());
    const timer = window.setInterval(refresh, 60_000);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  const mirror = buildMirror(today, ratings.value ?? {}, vault.value?.items ?? emptyVault.items);
  const ready = ratings.ready && vault.ready;
  const note = ready && mirror.mostOften.count > 0
    ? content("tagged", { tag: tag(mirror.mostOften.tag), count: mirror.mostOften.count })
    : ready ? content(`ratings.${mirror.change}`) : null;

  return (
    <ScreenColumn>
      <OfflineBootstrap />
      <PrivateHeading eyebrow={t("eyebrow")} title={t("headline")} />
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-1">
          <Eyebrow tone="muted">{t("chart")}</Eyebrow>
          <p className="text-xs text-muted">{t("fromCheckIns")}</p>
        </div>
        {ratings.ready && (
          <>
            <ul className="mt-4 grid h-40 grid-cols-8 items-end gap-2 border-b border-border">
              {mirror.weeks.map(({ date, rating }) => (
                <li key={date}
                  className={cn("rounded-xl", rating ? colors[rating - 1] : "bg-sunken")}
                  style={{ height: rating ? `${rating * 25}%` : "7%" }}>
                  <span className="sr-only">
                    {t("weekValue", { date: dateLabel(date), value: rating ? t(`rating.${rating}`) : t("missing") })}
                  </span>
                </li>
              ))}
            </ul>
            <div aria-hidden className="mt-2 flex justify-between gap-2 text-xs text-muted">
              <span>{dateLabel(mirror.weeks[0].date)}</span><span>{dateLabel(mirror.current)}</span>
            </div>
          </>
        )}
        {!ratings.ready && <p className="mt-3 text-sm text-muted">{t(ratings.failed ? "loadError" : "loading")}</p>}
      </Card>

      {ratings.ready && <CheckIn key={mirror.current} rating={ratings.value?.[mirror.current]}
        onSave={(rating) => ratings.update((previous) => ({ ...previous, [mirror.current]: rating }))} />}

      <Card glow="purple">
        <Eyebrow tone="purple">{t("noticed")}</Eyebrow>
        {note && <p className="mt-2 font-serif text-[23px] leading-tight">{note}</p>}
        {ready && mirror.mostOften.count > 0 && mirror.change !== "missing" && (
          <p className="mt-3 text-sm leading-relaxed text-muted-strong">{content(`ratings.${mirror.change}`)}</p>
        )}
        <p className="mt-3 text-sm leading-relaxed text-muted-strong">{ready ? content("context") : t(vault.failed || ratings.failed ? "loadError" : "loading")}</p>
        <button type="button" className="mt-2 flex min-h-11 items-center gap-2 text-sm font-semibold text-accent-ink"
          onClick={() => {
            if (!navigator.onLine) return router.push("/kitchen/now");
            askForPersonOnOpen();
            router.push("/kitchen/ask");
          }}>
          {t("talk")} <span aria-hidden>→</span>
        </button>
      </Card>
    </ScreenColumn>
  );
}

function CheckIn({ rating, onSave }: { rating?: Rating; onSave: (rating: Rating) => Promise<void> }) {
  const t = useTranslations("mirror");
  const [pick, setPick] = useState<Rating | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<"saved" | "saveError" | null>(null);
  const chosen = pick ?? rating;
  // TODO(design): no frame for this screen. Use the existing card and choice chips.
  return (
    <Card>
      <Eyebrow tone="muted">{t("weekly")}</Eyebrow>
      <h2 id="week-rating" className="mt-1 font-serif text-xl">{t("question")}</h2>
      <div role="group" aria-labelledby="week-rating" className="mt-2.5 flex flex-wrap gap-1.5">
        {choices.map((value) => <Chip key={value} selected={chosen === value} disabled={busy}
          className="px-3 text-xs" onClick={() => { setPick(value); setNotice(null); }}>{t(`rating.${value}`)}</Chip>)}
      </div>
      <Button type="button" disabled={busy || !chosen || chosen === rating} className="mt-3 min-h-11"
        onClick={async () => {
          if (!chosen || busy) return;
          const checked = ratingSchema.parse(chosen);
          setBusy(true);
          try {
            await onSave(checked);
            setNotice("saved");
          } catch {
            setNotice("saveError");
          } finally {
            setBusy(false);
          }
        }}>{t("save")}</Button>
      {notice && <p role="status" className="mt-2 text-sm text-muted">{t(notice)}</p>}
    </Card>
  );
}
