"use client";

import { useTranslations } from "next-intl";
import { SectionLinks } from "@/components/nav/SectionLinks";
import { BackLink, Card, Eyebrow, ScreenColumn } from "@/components/ui";

// Safety section (bottom nav "Safety"): her on-phone tools in one place.
// TODO(design): no frame for this hub; built from the Safety plan hero card and the row list.
export default function Page() {
  const t = useTranslations("common");
  return (
    <ScreenColumn>
      <Card tone="hero" className="pb-8">
        <BackLink href="/kitchen" label={t("back")} />
        <Eyebrow tone="green" className="mt-8">{t("safetyHub.eyebrow")}</Eyebrow>
        <h1 className="mt-3 font-serif text-[32px] leading-[1.1] text-fg">{t("safetyHub.heading")}</h1>
        <p className="mt-4 text-base leading-relaxed text-muted">{t("safetyHub.body")}</p>
      </Card>
      <SectionLinks section="safety" heading={false} />
    </ScreenColumn>
  );
}
