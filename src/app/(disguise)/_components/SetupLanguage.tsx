"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Card, Chip, Eyebrow } from "@/components/ui";
import { setLocale } from "@/i18n/actions";
import { locales } from "@/i18n/config";

export function SetupLanguage() {
  const t = useTranslations("setup");
  const common = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <Card>
      <Eyebrow tone="slate">{t("language")}</Eyebrow>
      <div className="mt-3 flex flex-wrap gap-2">
        {locales.map((language) => (
          <Chip key={language} selected={language === locale} disabled={pending} lang={language}
            onClick={() => startTransition(async () => {
              await setLocale(language);
              router.refresh();
            })}>
            {common(`languages.${language}`)}
          </Chip>
        ))}
      </div>
    </Card>
  );
}
