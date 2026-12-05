"use client";

import { SectionLinks } from "@/components/nav/SectionLinks";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { SimulatedBadge } from "@/components/safety";
import { Card, Eyebrow, ScreenColumn } from "@/components/ui";
import { helpContent, services } from "@/content";
import { isLocale } from "@/i18n/config";
import { CRISIS_CONTACTS } from "@/lib/crisis";
import { LearningBack, learningHero } from "../_learning/controls";
import { OfflineBootstrap, quietAction } from "../_support/ui";

const tones = ["purple", "green", "slate"] as const;

// TODO(design): Help.dc.html is absent. Use the checked-in Get help PNG.
export default function Page() {
  const appLocale = useLocale();
  const t = useTranslations("help");
  const crisis = useTranslations("crisis");
  const locale = isLocale(appLocale) ? appLocale : "am";
  const { hotline, featured } = helpContent[locale];
  const helpline = CRISIS_CONTACTS[0];

  return (
    <ScreenColumn>
      <OfflineBootstrap />
      <header className={learningHero}>
        <LearningBack href="/kitchen" orange />
        <Eyebrow className="mt-5 text-on-accent">{hotline.label}</Eyebrow>
        <h1 className="mt-1 font-serif text-[68px] leading-none">{helpline.number}</h1>
        <p className="mt-4">{hotline.languages}</p>
        <a href={`tel:${helpline.tel}`} aria-label={crisis("call", { number: helpline.number })}
          className="mt-5 inline-flex min-h-12 items-center rounded-full bg-surface px-6 font-semibold text-accent-ink">
          {t("call")}
        </a>
      </header>

      <div className="flex items-center justify-between gap-2 px-2 pt-1">
        <Eyebrow tone="muted">{t("people")}</Eyebrow>
        <span aria-label={t("demoListings")}><SimulatedBadge /></span>
      </div>

      {featured.map(({ serviceId, label }, index) => {
        const item = services.find(({ id }) => id === serviceId);
        if (!item) return null;
        const tone = tones[index % tones.length];
        return (
          <Card key={serviceId} glow={tone}>
            <div className="flex items-center justify-between gap-3">
              <div>
                <Eyebrow tone={tone}>{label}</Eyebrow>
                <h2 className="mt-1 font-serif text-[23px] leading-tight">{item.name[locale]}</h2>
                <p className="mt-1 text-sm text-muted">{item.description[locale]}</p>
              </div>
              {/* NOTE(design-conflict): the displayed services are synthetic. The link opens options only. */}
              <Link href="/kitchen/places" className={quietAction}>{t("options")}</Link>
            </div>
          </Card>
        );
      })}

      <SectionLinks section="help" />
      <nav aria-label={t("title")} className="mt-auto flex flex-wrap justify-center gap-x-4 pt-2 text-sm font-semibold text-accent-ink">
        <Link className="flex min-h-11 items-center" href="/kitchen/places">{t("directory")}</Link>
        <Link className="flex min-h-11 items-center" href="/kitchen/steps">{t("journey")}</Link>
        <Link className="flex min-h-11 items-center" href="/kitchen/rights">{t("rights")}</Link>
        <Link className="flex min-h-11 items-center" href="/kitchen/elders">{t("elders")}</Link>
        <Link className="flex min-h-11 items-center" href="/kitchen/now">{t("emergency")}</Link>
      </nav>
    </ScreenColumn>
  );
}
