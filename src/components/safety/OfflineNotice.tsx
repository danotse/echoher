"use client";

import { useTranslations } from "next-intl";
import { Card, Eyebrow } from "@/components/ui";
import { useOnline } from "@/lib/offline/useOnline";
import { CrisisCard } from "./CrisisCard";

/**
 * Calm offline state for online-only screens (CLAUDE.md §11): renders nothing while online;
 * offline, says what still works and shows the crisis numbers. Styled like Echo's offline card.
 */
export function OfflineNotice() {
  const t = useTranslations("crisis.offline");
  const online = useOnline();
  if (online) return null;
  return (
    <>
      <Card glow="slate" role="status">
        <Eyebrow tone="slate">{t("eyebrow")}</Eyebrow>
        <p className="mt-1 font-serif text-[26px] leading-tight text-fg">{t("heading")}</p>
        <p className="mt-2 text-base text-muted">{t("body")}</p>
      </Card>
      <CrisisCard />
    </>
  );
}
