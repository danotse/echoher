"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Card, CheckCircle, Eyebrow, ScreenColumn } from "@/components/ui";
import { eldersGuides } from "@/content";
import { isLocale } from "@/i18n/config";
import { GuideNote, OfflineBootstrap, quietAction, SupportHeading } from "../_support/ui";

// TODO(design): Elders.dc.html is absent. Use the checked-in Elders meeting PNG.
export default function Page() {
  const locale = useLocale();
  const t = useTranslations("elders");
  const guide = eldersGuides[isLocale(locale) ? locale : "am"];

  return (
    <ScreenColumn>
      <OfflineBootstrap />
      {/* NOTE(design-conflict): the app cannot know the date of a real meeting. */}
      <SupportHeading eyebrow={guide.eyebrow} title={guide.title} intro={guide.intro} tone="orange" />
      <Card glow="purple">
        <Eyebrow tone="purple">{guide.itemsTitle}</Eyebrow>
        <ul className="mt-1 divide-y divide-border border-t border-border">
          {guide.items.map((item) => (
            <li key={item} className="flex min-h-12 items-start gap-3 py-3 text-sm leading-relaxed">
              <CheckCircle checked />{item}
            </li>
          ))}
        </ul>
      </Card>
      <Card glow="green">
        <Eyebrow tone="green">{guide.extra.label}</Eyebrow>
        <ul className="mt-3 flex flex-wrap gap-2">
          {guide.extra.prompts?.map((prompt) => (
            <li key={prompt} className="rounded-full border border-border bg-hero px-4 py-2 text-sm">{prompt}</li>
          ))}
        </ul>
      </Card>
      {guide.advocate && (
        <Card glow="accent">
          <div className="flex items-center justify-between gap-3">
            <div>
              <Eyebrow>{guide.advocate.label}</Eyebrow>
              <h2 className="mt-1 font-serif text-[22px] leading-tight">{guide.advocate.title}</h2>
            </div>
            <Link href="/kitchen/places" className={quietAction}>{t("find")}</Link>
          </div>
        </Card>
      )}
      <GuideNote review={guide.review} />
    </ScreenColumn>
  );
}
