"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Card, Chip, Eyebrow, Rings, ScreenColumn } from "@/components/ui";
import { useSpace } from "@/lib/crypto";
import { useMyReports } from "@/lib/report/client";
import { SITUATION_CHOICES, type SituationChoiceId } from "@/lib/situation";
import { KITCHEN_DESTINATIONS } from "./destinations";

// Safe space home (Home.dc.html).
const TILES = [
  { href: "/kitchen/taste", eyebrow: "recognize", title: "recognizeTitle", tone: "accent-ink", glow: "accent" },
  { href: "/kitchen/ask", eyebrow: "share", title: "shareTitle", tone: "purple", glow: "purple" },
  { href: "/kitchen/basics", eyebrow: "learn", title: "learnTitle", tone: "green", glow: "green" },
  { href: "/kitchen/help", eyebrow: "help", title: "helpTitle", tone: "slate", glow: "slate" },
  { href: "/kitchen/share/report", eyebrow: "report", title: "reportTitle", tone: "accent-ink", glow: "accent" },
] as const;

export function HomeScreen() {
  const t = useTranslations("home");
  const all = useTranslations();
  const common = useTranslations("common");
  const { settings, updateSettings } = useSpace();
  const choice = settings?.situation ?? null;

  function choose(id: SituationChoiceId) {
    // Tapping the chosen chip again clears it. Stored encrypted, only on this phone.
    void updateSettings({ situation: choice === id ? null : id });
  }

  return (
    <ScreenColumn>
      <Card tone="hero" className="pb-7">
        <p className="flex items-center gap-2.5 text-[15px] text-muted">
          <span aria-hidden className="size-2 rounded-full bg-green-dot" />
          {t("status")}
        </p>
        <div className="mt-7 flex items-center gap-4">
          <Rings className="size-[72px] [&>span]:size-12" />
          <div>
            <h1 className="font-serif text-5xl leading-none text-fg">{t("greeting")}</h1>
            <p lang="am" className="mt-2 font-ethiopic text-[22px] leading-none text-accent-ink">
              {t("subtitle")}
            </p>
          </div>
        </div>

        <h2 className="mt-7 font-serif text-[28px] leading-tight text-fg">{t("happening")}</h2>
        <div role="group" aria-label={t("happening")} className="mt-4 flex flex-wrap gap-2">
          {SITUATION_CHOICES.map((c) => (
            <Chip key={c.id} selected={choice === c.id} onClick={() => choose(c.id)}>
              {t(`situations.${c.id}`)}
            </Chip>
          ))}
        </div>
        <p className="mt-4 text-[15px] leading-relaxed text-muted">{t(`situationNote.${choice ?? "none"}`)}</p>
      </Card>

      <div className="grid grid-cols-2 gap-2.5">
        {TILES.map((tile) => (
          <Link key={tile.href} href={tile.href} className="block">
            <Card glow={tile.glow} className="flex h-[111px] flex-col justify-between p-4" as="div">
              <Eyebrow tone={tile.tone}>{t(`tiles.${tile.eyebrow}`)}</Eyebrow>
              <p className="mt-8 font-serif text-[22px] leading-tight text-fg">{t(`tiles.${tile.title}`)}</p>
            </Card>
          </Link>
        ))}
        <MyReportsTile />
      </div>

      {/* Temporary "More" list until a nav design exists (CLAUDE.md §6). TODO(design) */}
      <Card className="py-2">
        <Eyebrow tone="muted" className="pt-3">
          {common("more")}
        </Eyebrow>
        <ul className="mt-1">
          {KITCHEN_DESTINATIONS.map(({ href, ns, titleKey = "title" }) => (
            <li key={href} className="border-b border-line last:border-b-0">
              <Link href={href} className="flex min-h-12 items-center justify-between text-base text-fg">
                {all(`${ns}.${titleKey}`)}
                <span aria-hidden className="text-muted">
                  →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>

      <div className="sticky bottom-4 mt-2 flex items-center justify-between gap-3 rounded-card bg-surface py-3 pl-5 pr-3">
        <div className="min-w-0">
          <p className="text-[17px] font-semibold text-fg">{t("danger")}</p>
          <p className="text-[14px] text-muted">{t("dangerSub")}</p>
        </div>
        <a
          href="tel:7711"
          className="flex h-12 shrink-0 items-center rounded-full bg-accent-gradient px-5 text-lg font-semibold text-on-accent"
        >
          {t("call")}
        </a>
      </div>
    </ScreenColumn>
  );
}

/** "My reports" in the home tile style, with an in-app badge when an organization changed something. */
function MyReportsTile() {
  const t = useTranslations("report.mine");
  const { anyChanged } = useMyReports(false);
  return (
    <Link href="/kitchen/share/reports" className="block">
      <Card glow="purple" className="flex h-[111px] flex-col justify-between p-4" as="div">
        <span className="flex items-center justify-between">
          <Eyebrow tone="purple">{t("tileEyebrow")}</Eyebrow>
          {anyChanged ? <span aria-label={t("changed")} className="size-3 rounded-full bg-accent" /> : null}
        </span>
        <p className="mt-8 font-serif text-[22px] leading-tight text-fg">{t("tileTitle")}</p>
      </Card>
    </Link>
  );
}
