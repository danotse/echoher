"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { QuickExit } from "@/components/safety";
import { Card, Rings, ScreenColumn } from "@/components/ui";
import { SetupLanguage } from "./SetupLanguage";

// TODO(design): no frame for this screen.
export function Welcome() {
  const t = useTranslations("setup");
  return (
    <ScreenColumn>
      <QuickExit />
      <Card tone="hero" className="pt-10">
        <Rings />
        <h1 className="mt-5 font-serif text-[32px] leading-tight">{t("welcome.title")}</h1>
        <p className="mt-4 text-base leading-relaxed text-muted">{t("welcome.body")}</p>
        <p className="mt-3 text-base leading-relaxed text-muted">{t("welcome.disguise")}</p>
      </Card>
      <SetupLanguage />
      <Link href="/kitchen/setup" replace
        className="flex min-h-[52px] items-center justify-center rounded-full bg-accent-gradient px-5 font-semibold text-on-accent">
        {t("continue")}
      </Link>
    </ScreenColumn>
  );
}
