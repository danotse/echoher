"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { registerSensitiveState, SimulatedBadge } from "@/components/safety";
import { Card, Eyebrow, ScreenColumn } from "@/components/ui";
import { listServices } from "@/content";
import { areaIds, areaSchema, serviceCategories, type Service } from "@/content/schema";
import { isLocale } from "@/i18n/config";
import { CRISIS_CONTACTS } from "@/lib/crisis";
import { useSpace } from "@/lib/crypto";
import { useLearningSituation } from "@/lib/local/learning";
import { useLearningOffline } from "@/lib/offline/useLearningOffline";
import { getDemoCapacity } from "@/lib/simulated/capacity";
import { ChoicePill, SupportHeading, useSupportDate } from "../_support/ui";

type Area = Service["area"];
type Category = "all" | Service["categories"][number];
const helpline = CRISIS_CONTACTS[0];
const palette = [
  { ink: "text-purple", fill: "bg-purple-soft" },
  { ink: "text-slate", fill: "bg-slate-soft" },
  { ink: "text-green", fill: "bg-green-soft" },
  { ink: "text-accent-ink", fill: "bg-accent-soft" },
] as const;

export function DirectoryScreen() {
  const t = useTranslations("places");
  const crisis = useTranslations("crisis");
  const appLocale = useLocale();
  const locale = isLocale(appLocale) ? appLocale : "am";
  const { settings } = useSpace();
  const [area, setArea] = useState<Area | "">("");
  const [picked, setPicked] = useState<Category | null>(null);
  const category = picked ?? (settings?.adult === false ? "child" : "all");
  const [term, setTerm] = useState("");
  const [showAll, setShowAll] = useState(false);
  const { situation } = useLearningSituation();
  const selectedSituation = showAll || category === "child" ? null : situation;
  const formatDate = useSupportDate();
  const normalize = (value: string) => value.normalize("NFKC").toLocaleLowerCase(locale);
  const query = normalize(term.trim());
  useLearningOffline();

  useEffect(() => registerSensitiveState(() => {
    setArea("");
    setPicked(null);
    setShowAll(false);
    setTerm("");
  }), []);

  const entries = listServices(selectedSituation ?? undefined)
    .filter((item) => (!area || item.area === area) &&
      (category === "all" || item.categories.includes(category)) &&
      [item.name[locale], item.description[locale], t(`areas.${item.area}`), ...item.categories.map((cat) => t(`categories.${cat}`))]
        .some((text) => normalize(text).includes(query)));
  if (area) {
    entries.sort((a, b) => (a.distanceKm[area] ?? Infinity) - (b.distanceKm[area] ?? Infinity));
  }
  const showHotline = (category === "all" || category === "hotline" || category === "child") &&
    normalize(`${helpline.number} ${t("hotline")} ${t("national")}`).includes(query);

  return (
    <ScreenColumn className="lg:max-w-[1040px]">
      <SupportHeading eyebrow={t("eyebrow")} title={t("headline")} />
      <div className="flex min-w-0 gap-2">
        <label className="flex min-w-0 flex-1 items-center gap-2 rounded-full bg-surface px-4">
          <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0 text-muted">
            <circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" />
          </svg>
          <input type="search" aria-label={t("search")} placeholder={t("search")} autoComplete="off"
            value={term} onChange={(event) => setTerm(event.target.value)}
            className="min-h-12 min-w-0 w-full bg-transparent text-sm text-fg placeholder:text-muted" />
        </label>
        <select aria-label={t("chooseArea")} value={area}
          onChange={({ target }) => setArea(areaSchema.safeParse(target.value).data ?? "")}
          className="min-h-12 w-[38%] rounded-full bg-surface px-3 text-sm font-semibold">
          <option value="">{t("allAreas")}</option>
          {areaIds.map((id) => <option key={id} value={id}>{t(`areas.${id}`)}</option>)}
        </select>
      </div>
      <div className="flex gap-2 overflow-x-auto p-0.5 md:flex-wrap md:overflow-visible">
        <ChoicePill selected={category === "all"} onClick={() => setPicked("all")}>{t("all")}</ChoicePill>
        {serviceCategories.map((item) => (
          <ChoicePill key={item} selected={category === item} onClick={() => setPicked(item)}>{t(`categories.${item}`)}</ChoicePill>
        ))}
      </div>

      {settings?.adult === false && <p className="px-2 text-sm text-muted">{t("childHint")}</p>}
      {situation && <ChoicePill selected={showAll} onClick={() => setShowAll(!showAll)}>{t("showAll")}</ChoicePill>}
      <Card className="p-[18px]">
        <ul className="divide-y divide-line lg:grid lg:grid-cols-2 lg:gap-x-6 lg:divide-y-0">
          {showHotline && <li>
            <a href={`tel:${helpline.tel}`} aria-label={crisis("call", { number: helpline.number })}
              className="flex min-h-[70px] items-center gap-3 py-2">
              <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-accent-soft font-serif text-xl text-accent-ink">7</span>
              <span className="min-w-0 flex-1">
                <Eyebrow>{t("categories.hotline")}</Eyebrow>
                <span className="block font-semibold">{helpline.number} · {t("hotline")}</span>
                <span className="block text-xs text-muted">{t("national")}</span>
              </span>
              <span aria-hidden className="text-xl text-accent-ink">›</span>
            </a>
          </li>}
          {entries.map((item, index) => {
            const color = palette[index % palette.length];
            const distance = area ? item.distanceKm[area] : undefined;
            const capacity = getDemoCapacity(item);
            return (
              <li key={item.id}>
                <details className="group py-2">
                  <summary className="flex min-h-[60px] cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden">
                    <span aria-hidden className={`grid size-11 shrink-0 place-items-center rounded-full font-serif text-xl ${color.ink} ${color.fill}`}>{Array.from(item.name[locale])[0]}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2">
                        <span className={`text-[11px] font-semibold uppercase tracking-wider ${color.ink}`}>{item.categories.map((cat) => t(`categories.${cat}`)).join(" · ")}</span>
                        <SimulatedBadge />
                      </span>
                      <span className="block font-semibold">{item.name[locale]}</span>
                      <span className="flex flex-wrap gap-x-2 text-xs text-muted">
                        <span>{distance === undefined ? t(`areas.${item.area}`) : t("distance", { distance, area: t(`areas.${item.area}`) })}</span>
                        {item.verifiedAt && <span className="text-green">{t("checked", { date: formatDate(item.verifiedAt) })}</span>}
                      </span>
                    </span>
                    <span aria-hidden className="text-xl text-accent-ink group-open:rotate-90">›</span>
                  </summary>
                  <div className="ml-14 pb-2 pt-1 text-sm text-muted">
                    <p>{item.description[locale]}</p>
                    {!item.verifiedAt && <p className="mt-1">{t("unchecked")}</p>}
                    {capacity && <p className="mt-1 flex flex-wrap items-center gap-2"><SimulatedBadge />{t(capacity)}</p>}
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
        {!entries.length && !showHotline && <p role="status" className="py-4 text-center text-sm text-muted">{t("empty")}</p>}
      </Card>
      <p className="px-4 text-center text-sm text-muted">{t("demoNote")}</p>
    </ScreenColumn>
  );
}
