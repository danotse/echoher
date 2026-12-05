"use client";

import { useTranslations } from "next-intl";
import { Button, Card, Eyebrow, ScreenColumn, ScreenFooter } from "@/components/ui";
import type { ReportAnswers } from "@/lib/contracts";
import { ethiopianDayOf, gregorianDayIn, toEthiopian } from "@/lib/ethiopian-date";
import { useVault } from "@/lib/local/vault";

/**
 * Report pack for the police: a statement, a timeline and her evidence list, built and shown
 * on her phone only. Nothing is ever sent to the police (or anywhere) from here.
 * TODO(design): no frame; built from the Referral.dc.html card style.
 */
export function PolicePack({ answers, onBack }: { answers: ReportAnswers; onBack: () => void }) {
  const t = useTranslations("report");
  const common = useTranslations("common");
  const { vault, ready } = useVault();
  const months = common.raw("calendar.months") as string[];
  const ethDate = (d: Date) => {
    const e = toEthiopian(gregorianDayIn(d));
    return `${months[e.month - 1]} ${e.day}, ${e.year}`;
  };
  const today = ethiopianDayOf(new Date());

  const lines = [
    answers.abuseTypes.length ? t("pack.happened", { list: answers.abuseTypes.map((v) => t(`abuseTypes.${v}`)).join(", ") }) : null,
    answers.when ? t("pack.when", { when: t(`when.${answers.when}`) }) : null,
    answers.who ? t("pack.who", { who: t(`who.${answers.who}`) }) : null,
    answers.region ? t("pack.region", { region: t(`regions.${answers.region}`) }) : null,
    answers.wants.length ? t("pack.wants", { list: answers.wants.map((v) => t(`wants.${v}`)).join(", ") }) : null,
  ].filter((l): l is string => Boolean(l));

  const evidence = ready ? vault.items : [];

  return (
    <ScreenColumn>
      <Card tone="hero" className="pb-8 print:bg-transparent">
        <button type="button" onClick={onBack} aria-label={t("pack.back")} className="flex size-10 items-center justify-center rounded-full bg-surface text-lg text-fg print:hidden">
          ←
        </button>
        <Eyebrow className="mt-8">{t("pack.eyebrow")}</Eyebrow>
        <h1 className="mt-3 font-serif text-[32px] leading-[1.1] text-fg">{t("pack.heading")}</h1>
        <p className="mt-4 text-base leading-relaxed text-muted">{t("pack.note")}</p>
      </Card>

      <Card>
        <Eyebrow tone="purple">{t("pack.statement")}</Eyebrow>
        <div className="mt-3 flex flex-col gap-1.5 text-base text-fg">
          {lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      </Card>

      <Card>
        <Eyebrow tone="slate">{t("pack.timeline")}</Eyebrow>
        <ul className="mt-3 flex flex-col gap-1.5 text-base text-fg">
          {answers.when ? <li>{t(`when.${answers.when}`)}</li> : null}
          <li>{t("pack.made", { date: `${months[today.month - 1]} ${today.day}, ${today.year}` })}</li>
        </ul>
      </Card>

      <Card glow="green">
        <Eyebrow tone="green">{t("pack.evidence")}</Eyebrow>
        {evidence.length === 0 ? (
          <p className="mt-3 text-[15px] text-muted">{t("pack.noEvidence")}</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-1.5 text-base text-fg">
            {evidence.map((item) => (
              <li key={item.id}>
                {item.kind === "note" ? t("pack.note_item") : t("pack.photo_item")} · {ethDate(new Date(item.createdAt))}
                {item.kind === "note" ? <span className="block text-[15px] text-muted">{item.text.slice(0, 160)}</span> : null}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <ScreenFooter>
        <Button onClick={() => window.print()} className="print:hidden">
          {t("pack.print")}
        </Button>
      </ScreenFooter>
    </ScreenColumn>
  );
}
