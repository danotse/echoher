"use client";

import Link from "next/link";
import { DemoAccounts } from "@/components/demo/DemoAccounts";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Card, Chip, Eyebrow, Rings, ScreenColumn } from "@/components/ui";
import { useSpace } from "@/lib/crypto";
import { SITUATION_CHOICES, type SituationChoiceId } from "@/lib/situation";

// Safe space home (Home.dc.html).
const TILES = [
  { href: "/kitchen/taste", eyebrow: "recognize", title: "recognizeTitle", tone: "accent-ink", glow: "accent" },
  { href: "/kitchen/ask", eyebrow: "share", title: "shareTitle", tone: "purple", glow: "purple" },
  { href: "/kitchen/basics", eyebrow: "learn", title: "learnTitle", tone: "green", glow: "green" },
  { href: "/kitchen/help", eyebrow: "help", title: "helpTitle", tone: "slate", glow: "slate" },
] as const;

// Only the most common situations show at first; the rest are one tap away ("More…").
// Every situation stays available; the one she chose always stays visible.
const FIRST_SITUATIONS = 3;

export function HomeScreen() {
  const t = useTranslations("home");
  const { settings, updateSettings } = useSpace();
  const choice = settings?.situation ?? null;
  const [allSituations, setAllSituations] = useState(false);
  const shownSituations = allSituations
    ? SITUATION_CHOICES
    : SITUATION_CHOICES.filter((c, i) => i < FIRST_SITUATIONS || c.id === choice);

  function choose(id: SituationChoiceId) {
    // Tapping the chosen chip again clears it. Stored encrypted, only on this phone.
    void updateSettings({ situation: choice === id ? null : id });
  }

  return (
    <ScreenColumn className="lg:grid lg:max-w-[1040px] lg:grid-cols-[minmax(0,1fr)_340px] lg:content-start lg:items-start">
      {/* Report abuse first: the most important action, one tap from Home. Right padding keeps
          the text clear of the fixed Exit control. TODO(design): not in Home.dc.html. */}
      <Link
        href="/kitchen/share/report"
        className="flex min-h-[76px] flex-col justify-center rounded-card bg-accent-gradient py-3 pl-5 pr-28 text-on-accent lg:col-span-2"
      >
        <span className="font-serif text-[24px] leading-tight">{t("reportTop.title")}</span>
        <span className="mt-0.5 text-[14px] opacity-90">{t("reportTop.sub")}</span>
      </Link>
      <Card tone="hero" className="pb-7 lg:col-start-1">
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
          {shownSituations.map((c) => (
            <Chip key={c.id} selected={choice === c.id} onClick={() => choose(c.id)}>
              {t(`situations.${c.id}`)}
            </Chip>
          ))}
          <Chip onClick={() => setAllSituations((v) => !v)} aria-expanded={allSituations}>
            {allSituations ? t("fewerSituations") : t("moreSituations")}
          </Chip>
        </div>
        <p className="mt-4 text-[15px] leading-relaxed text-muted">{t(`situationNote.${choice ?? "none"}`)}</p>
      </Card>

      <div className="grid grid-cols-2 gap-2.5 lg:col-start-1 lg:gap-4">
        {TILES.map((tile) => (
          <Link key={tile.href} href={tile.href} className="block">
            <Card glow={tile.glow} className="flex h-[111px] flex-col justify-between p-4 md:h-auto md:min-h-32 md:p-5" as="div">
              <Eyebrow tone={tile.tone}>{t(`tiles.${tile.eyebrow}`)}</Eyebrow>
              <p className="mt-8 font-serif text-[22px] leading-tight text-fg">{t(`tiles.${tile.title}`)}</p>
            </Card>
          </Link>
        ))}
      </div>

      <div className="mt-1 flex items-center justify-between gap-3 rounded-card bg-surface py-3 pl-5 pr-3 lg:col-start-2 lg:row-span-2 lg:row-start-2 lg:mt-0">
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
      <DemoAccounts />
    </ScreenColumn>
  );
}

