"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { Button, Card, Eyebrow } from "@/components/ui";

/**
 * Police only after a safety check and her explicit yes (consent dial, safety rule 8).
 * TODO(design): no frame for this step; built from Card + Button like the Privacy confirm step.
 */
export function PoliceCheck({ onYes, onNo }: { onYes: () => void; onNo: () => void }) {
  const t = useTranslations("share.police");
  const titleRef = useRef<HTMLHeadingElement>(null);

  // Move focus to the question so a screen reader reads it first.
  useEffect(() => titleRef.current?.focus(), []);

  return (
    <Card className="w-full" role="alertdialog" aria-labelledby="police-title" aria-describedby="police-body">
      <Eyebrow>{t("eyebrow")}</Eyebrow>
      <h2 id="police-title" ref={titleRef} tabIndex={-1} className="mt-2 font-serif text-2xl leading-snug text-fg focus:outline-none">
        {t("title")}
      </h2>
      <p id="police-body" className="mt-2 text-base text-muted">
        {t("body")}
      </p>
      <Button className="mt-5" onClick={onYes}>
        {t("yes")}
      </Button>
      <button type="button" onClick={onNo} className="mt-2 min-h-11 w-full text-base text-muted">
        {t("no")}
      </button>
    </Card>
  );
}
