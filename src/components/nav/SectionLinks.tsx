"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Card, Eyebrow } from "@/components/ui";
import { useMyReports } from "@/lib/report/client";
import { SECTION_LINKS } from "./sections";

// The rest of a section's screens, as a short list (styled like the old "More" rows).
export function SectionLinks({ section, heading = true }: { section: keyof typeof SECTION_LINKS; heading?: boolean }) {
  const t = useTranslations();
  const { anyChanged } = useMyReports(false);
  return (
    <Card className="py-2">
      {heading ? <Eyebrow tone="muted" className="pt-3">{t("common.more")}</Eyebrow> : null}
      <ul className={heading ? "mt-1" : ""}>
        {SECTION_LINKS[section].map(({ href, label }) => (
          <li key={href} className="border-b border-line last:border-b-0">
            <Link href={href} className="flex min-h-12 items-center justify-between gap-3 text-base text-fg">
              <span className="flex items-center gap-2">
                {t(label)}
                {href === "/kitchen/share/reports" && anyChanged ? (
                  <span aria-label={t("report.mine.changed")} className="size-2.5 rounded-full bg-accent" />
                ) : null}
              </span>
              <span aria-hidden className="text-muted">→</span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
