"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { DISGUISE_HOME } from "@/components/safety/quick-exit";
import { BackLink, Button, Card, Eyebrow, Row, ScreenColumn, ScreenFooter } from "@/components/ui";
import { useSpace } from "@/lib/crypto";

function relativeTime(locale: string, from: number): string {
  const minutes = Math.round((from - Date.now()) / 60_000);
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  if (Math.abs(minutes) < 60) return rtf.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return rtf.format(hours, "hour");
  return rtf.format(Math.round(hours / 24), "day");
}

/**
 * Encryption on her phone + wipe everything (Privacy.dc.html).
 *
 * NOTE(design-conflict): the design says "Your notes, vault and chats — Encrypted",
 * "Everything you write is locked" and "Scrambled. Even we cannot read it." Counselor
 * chats are stored on our server without her name but NOT encrypted (safety rule 11),
 * so the copy names what is really encrypted and the server card lists what we hold.
 */
export function PrivacyScreen() {
  const t = useTranslations("lock");
  const common = useTranslations("common");
  const locale = useLocale();
  const { settings, wipe } = useSpace();
  const [stage, setStage] = useState<"idle" | "confirm" | "wiping" | "serverFailed">("idle");

  if (!settings) return null;

  async function confirmWipe() {
    setStage("wiping");
    const { server } = await wipe();
    if (server) window.location.replace(DISGUISE_HOME);
    else setStage("serverFailed");
  }

  return (
    <ScreenColumn>
      <Card tone="hero" className="pb-8">
        <BackLink href="/kitchen" label={common("back")} />
        <Eyebrow tone="green" className="mt-8">
          {t("eyebrow")}
        </Eyebrow>
        <h1 className="mt-3 font-serif text-[40px] leading-[1.1] text-fg">{t("heading")}</h1>
        <p className="mt-4 text-base leading-relaxed text-muted">{t("body")}</p>
      </Card>

      <Card className="py-1">
        <Row muted label={t("savedHere")} value={<span className="text-green">{t("encrypted")}</span>} />
        <Row muted label={t("account")} value={settings.kept ? t("kept", { handle: settings.handle }) : t("none")} />
        <Row muted label={t("phoneName")} value={t("neverAsked")} />
        <Row
          muted
          label={t("lastLocked")}
          value={settings.lockedAt ? relativeTime(locale, settings.lockedAt) : t("notYet")}
        />
      </Card>

      <Card glow="purple">
        <Eyebrow tone="purple">{t("serverHolds")}</Eyebrow>
        <div className="mt-1">
          <Row muted label={t("serverName")} value={t("nothing")} />
          <Row muted label={t("serverChats")} value={t("serverChatsValue")} />
          <Row muted label={t("serverReferrals")} value={t("scrambled")} />
        </div>
        <p className="mt-3 text-[15px] text-muted">{t("serverNote")}</p>
      </Card>

      <ScreenFooter>
        {stage === "idle" ? (
          <>
            <Button variant="outline" onClick={() => setStage("confirm")}>
              {t("wipe")}
            </Button>
            <p className="text-[15px] text-muted">{t("wipeNote")}</p>
          </>
        ) : stage === "serverFailed" ? (
          <Card className="w-full">
            <p role="alert" className="text-base text-fg">
              {t("serverFailed")}
            </p>
            <Button className="mt-4" onClick={() => window.location.replace(DISGUISE_HOME)}>
              {t("close")}
            </Button>
          </Card>
        ) : (
          // TODO(design): no frame for the confirm step; built from Card + Button.
          <Card className="w-full" role="alertdialog" aria-labelledby="wipe-title">
            <h2 id="wipe-title" className="font-serif text-2xl text-fg">
              {t("confirmTitle")}
            </h2>
            <p className="mt-2 text-base text-muted">{t("confirmBody")}</p>
            <Button className="mt-5" onClick={confirmWipe} disabled={stage === "wiping"}>
              {stage === "wiping" ? t("wiping") : t("confirmYes")}
            </Button>
            <button
              type="button"
              onClick={() => setStage("idle")}
              disabled={stage === "wiping"}
              className="mt-2 min-h-11 w-full text-base text-muted"
            >
              {common("cancel")}
            </button>
          </Card>
        )}
      </ScreenFooter>
    </ScreenColumn>
  );
}
