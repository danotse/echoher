"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Card, Eyebrow, PinPad, ScreenColumn } from "@/components/ui";
import { useSpace } from "@/lib/crypto";

// TODO(design): no frame for the unlock screen; built from the Duress hero card + PinPad.
const FREE_TRIES = 5;
const BASE_WAIT_S = 30;

export function UnlockScreen() {
  const t = useTranslations("unlock");
  const common = useTranslations("common");
  const router = useRouter();
  const { status, unlock } = useSpace();
  const [checking, setChecking] = useState(false);
  const [wrong, setWrong] = useState(false);
  const [failures, setFailures] = useState(0);
  const [waitUntil, setWaitUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [resetKey, setResetKey] = useState(0);

  useEffect(() => {
    if (status === "open") router.replace("/kitchen");
    else if (status === "new") router.replace("/kitchen/setup");
    // Duress: straight to the plain calendar, as if the PIN simply opened the app.
    else if (status === "duress") router.replace("/");
  }, [status, router]);

  useEffect(() => {
    if (waitUntil <= now) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [waitUntil, now]);

  const secondsLeft = Math.max(0, Math.ceil((waitUntil - now) / 1000));

  async function onPin(pin: string) {
    setChecking(true);
    const result = await unlock(pin);
    setChecking(false);
    if (result !== "wrong") return; // the status effect navigates
    const n = failures + 1;
    setFailures(n);
    setWrong(true);
    setResetKey((k) => k + 1);
    if (n >= FREE_TRIES) {
      // 30 s after 5 tries, then doubling, so guessing a 4-digit PIN by hand takes days.
      const wait = BASE_WAIT_S * 2 ** (n - FREE_TRIES) * 1000;
      setWaitUntil(Date.now() + wait);
      setNow(Date.now());
    }
  }

  if (status !== "locked") return <div className="flex-1 bg-bg" />;

  return (
    <ScreenColumn>
      <Card tone="hero" className="pb-8 pt-[72px]">
        <Eyebrow>{t("eyebrow")}</Eyebrow>
        <h1 className="mt-3 font-serif text-[32px] leading-[1.1] text-fg">{t("heading")}</h1>
      </Card>
      <p role="alert" className="min-h-6 text-center text-[15px] text-accent-ink">
        {secondsLeft > 0 ? t("wait", { seconds: secondsLeft }) : checking ? t("checking") : wrong ? t("wrong") : null}
      </p>
      <PinPad
        onComplete={onPin}
        disabled={checking || secondsLeft > 0}
        resetKey={resetKey}
        deleteLabel={common("deleteDigit")}
        dotsLabel={common("pinDots")}
      />
    </ScreenColumn>
  );
}
