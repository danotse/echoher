"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Card, Eyebrow, ScreenColumn } from "@/components/ui";
import { rightsGuides } from "@/content";
import { isLocale } from "@/i18n/config";
import { GuideNote, OfflineBootstrap, SupportHeading } from "../_support/ui";

// TODO(design): Rights.dc.html is absent. Use the checked-in Honest rights guide PNG.
export default function Page() {
  const locale = useLocale();
  const t = useTranslations("rights");
  const guide = rightsGuides[isLocale(locale) ? locale : "am"];

  return (
    <ScreenColumn>
      <OfflineBootstrap />
      <SupportHeading eyebrow={guide.eyebrow} title={guide.title} intro={guide.intro} />
      <Card glow="green">
        <Eyebrow tone="green">{guide.itemsTitle}</Eyebrow>
        <ul className="mt-1 divide-y divide-border border-t border-border">
          {guide.items.map((item) => (
            <li key={item} className="flex min-h-11 items-center gap-3 py-2.5">
              <span aria-hidden className="size-2 shrink-0 rounded-full bg-green" />{item}
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <span aria-hidden className="pointer-events-none absolute -right-16 -top-16 size-40 rounded-full bg-honey blur-sm" />
        <div className="relative">
          <Eyebrow className="text-honey-ink">{guide.extra.label}</Eyebrow>
          <h2 className="mt-2 font-serif text-[23px] leading-tight">{guide.extra.title}</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-strong">{guide.extra.body}</p>
          <Link href="/kitchen/help" className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-accent-ink">
            {t("find")} <span aria-hidden>→</span>
          </Link>
        </div>
      </Card>
      <GuideNote review={guide.review} />
    </ScreenColumn>
  );
}
