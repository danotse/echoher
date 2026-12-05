"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { Card, Eyebrow, ScreenColumn, ScreenFooter } from "@/components/ui";

/**
 * After sending: the one-time code, shown in full here and kept encrypted on her phone.
 * TODO(design): no frame for this step; built from the hero Card and the code tile style.
 */
export function SentCode({ code, serviceName }: { code: string; serviceName: string }) {
  const t = useTranslations("share.card.sent");
  const titleRef = useRef<HTMLHeadingElement>(null);
  // The screen changes on success: move focus to the new heading for screen readers.
  useEffect(() => titleRef.current?.focus(), []);
  return (
    <ScreenColumn>
      <Card tone="hero" className="mt-14 pb-8">
        <Eyebrow tone="green">{t("eyebrow")}</Eyebrow>
        <h1 ref={titleRef} tabIndex={-1} className="mt-3 focus:outline-none font-serif text-[34px] leading-[1.15] text-fg">{t("title", { service: serviceName })}</h1>
        <p className="mt-6 rounded-tile bg-surface px-4 py-5 text-center font-mono text-[32px] tracking-[0.14em] text-fg">
          <span aria-hidden>{code}</span>
          {/* Read one character at a time. */}
          <span className="sr-only">{code.split("").join(" ")}</span>
        </p>
        <p className="mt-4 text-base leading-relaxed text-muted">{t("body")}</p>
      </Card>
      <ScreenFooter>
        <Link
          href="/kitchen/share"
          className="flex min-h-[52px] w-full items-center justify-center rounded-full bg-accent-gradient px-6 text-base font-semibold text-on-accent"
        >
          {t("done")}
        </Link>
      </ScreenFooter>
    </ScreenColumn>
  );
}
