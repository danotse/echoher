"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { writeDisguise } from "@/components/safety/disguise";
import { registerSensitiveState } from "@/components/safety/quick-exit";
import { Button, Card, Eyebrow, PinPad, Rings, ScreenColumn, ScreenFooter } from "@/components/ui";
import { useSpace } from "@/lib/crypto";
import { generateHandle } from "@/lib/crypto/handle";
import { ethiopianDayOf } from "@/lib/ethiopian-date";
import { KenCalendar } from "../../../(disguise)/_components/KenCalendar";
import { SetupLanguage } from "../../../(disguise)/_components/SetupLanguage";
import { ReturnForm } from "../key/ReturnForm";

type Step = "choose" | "return" | "age" | "pin" | "confirm" | "practice" | "practiced";

export function SetupFlow() {
  const t = useTranslations("setup");
  const common = useTranslations("common");
  const router = useRouter();
  const { status, create } = useSpace();
  const [step, setStep] = useState<Step>("choose");
  const [handle, setHandle] = useState<string | null>(null);
  const [adult, setAdult] = useState(true);
  // True when she came back with her 4 words instead of starting fresh.
  const [kept, setKept] = useState(false);
  const [firstPin, setFirstPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [resetKey, setResetKey] = useState(0);

  // Generated on her phone only; never sent anywhere during setup.
  // eslint-disable-next-line react-hooks/set-state-in-effect -- random value must be created client-side
  useEffect(() => setHandle(generateHandle()), []);

  useEffect(() => registerSensitiveState(() => setFirstPin("")), []);

  // Already set up: this screen is not for her any more.
  useEffect(() => {
    if (saving) return;
    if (status === "open") router.replace("/kitchen");
    else if (status === "locked") router.replace("/kitchen/unlock");
    else if (status === "duress") router.replace("/");
  }, [status, saving, router]);

  if (status !== "new" && !saving) return <div className="flex-1 bg-bg" />;

  if (step === "choose") {
    return (
      <ChooseStep
        handle={handle}
        onNewHandle={() => setHandle(generateHandle())}
        onContinue={() => setStep("age")}
        onHaveWords={() => setStep("return")}
      />
    );
  }

  if (step === "return") {
    return (
      <ReturnForm
        onBack={() => setStep("choose")}
        onReturned={(returned) => {
          setHandle(returned);
          setKept(true);
          setStep("age");
        }}
      />
    );
  }

  if (step === "age") {
    return (
      <ScreenColumn>
        <Card tone="hero" className="pb-8">
          <StepStatus current={2} />
          <Eyebrow className="mt-8">{t("age.eyebrow")}</Eyebrow>
          <h1 className="mt-3 font-serif text-[32px] leading-[1.1] text-fg">{t("age.title")}</h1>
          <p className="mt-4 text-base text-muted">{t("age.body")}</p>
        </Card>
        {[
          { value: true, label: t("age.yes") },
          { value: false, label: t("age.no") },
        ].map((option) => (
          <button
            key={String(option.value)}
            type="button"
            onClick={() => {
              setAdult(option.value);
              setStep("pin");
            }}
            className="min-h-16 rounded-card bg-surface px-5 text-left text-[17px] text-fg"
          >
            {option.label}
          </button>
        ))}
      </ScreenColumn>
    );
  }

  const confirming = step === "confirm";

  function onPin(pin: string) {
    if (!confirming) {
      setFirstPin(pin);
      setError(null);
      setStep("confirm");
      setResetKey((k) => k + 1);
      return;
    }
    if (pin !== firstPin) {
      setError(t("pin.mismatch"));
      setFirstPin("");
      setStep("pin");
      setResetKey((k) => k + 1);
      return;
    }
    setStep("practice");
  }

  async function finish() {
    if (saving || !firstPin) return;
    setSaving(true);
    setError(null);
    try {
      await create({ pin: firstPin, handle: handle ?? generateHandle(), adult, kept });
      setFirstPin("");
      writeDisguise("calendar");
      router.replace("/kitchen");
    } catch {
      setSaving(false);
      setError(t("practice.retry"));
    }
  }

  if (step === "practice" || step === "practiced") {
    const practiced = step === "practiced";
    // TODO(design): no frame for this screen. Reuse the calendar and setup card.
    return (
      <div className="flex flex-col">
        <div className="mx-auto w-full max-w-[430px] px-4 pt-20">
          <Card>
            <p className="font-serif text-2xl" role="status">
              {t(practiced ? "practice.done" : "practice.hint")}
            </p>
            {practiced && (
              <Button type="button" className="mt-4" disabled={saving} onClick={() => void finish()}>
                {t(saving ? "pin.saving" : "continue")}
              </Button>
            )}
            {error && <p role="alert" className="mt-3 text-sm text-muted">{error}</p>}
          </Card>
        </div>
        <KenCalendar today={ethiopianDayOf(new Date())} onToday={() => setStep("practiced")} />
      </div>
    );
  }

  return (
    <ScreenColumn>
      <Card tone="hero" className="pb-8">
        <StepStatus current={2} />
        <Eyebrow className="mt-8">{t("pin.eyebrow")}</Eyebrow>
        <h1 className="mt-3 font-serif text-[32px] leading-[1.1] text-fg">
          {confirming ? t("pin.confirmTitle") : t("pin.title")}
        </h1>
        <p className="mt-4 text-base text-muted">{t("pin.body")}</p>
      </Card>
      <p role="alert" className="min-h-6 text-center text-[15px] text-accent-ink">
        {saving ? t("pin.saving") : error}
      </p>
      <PinPad
        onComplete={onPin}
        disabled={saving}
        resetKey={resetKey}
        deleteLabel={common("deleteDigit")}
        dotsLabel={common("pinDots")}
      />
    </ScreenColumn>
  );
}

function StepStatus({ current }: { current: 1 | 2 }) {
  const t = useTranslations("setup");
  // NOTE(design-conflict): the design puts "1 of 2" top-right, where the always-visible
  // Exit control (safety rule 5) sits, so the step count joins the status line instead.
  return (
    <p className="flex items-center gap-2.5 text-[15px] text-muted">
      <span aria-hidden className="size-2 rounded-full bg-green-dot" />
      {t("status")} · {t("step", { current, total: 2 })}
    </p>
  );
}

function ChooseStep(props: {
  handle: string | null;
  onNewHandle: () => void;
  onContinue: () => void;
  onHaveWords: () => void;
}) {
  const t = useTranslations("setup");
  return (
    <ScreenColumn>
      <Card tone="hero" className="pb-8">
        <StepStatus current={1} />
        <Rings className="mt-7" />
        <h1 className="mt-5 font-serif text-[32px] leading-[1.1] text-fg">{t("profileTitle")}</h1>
      </Card>

      <SetupLanguage />

      <Card glow="green">
        <Eyebrow tone="green">{t("nameLabel")}</Eyebrow>
        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="font-serif text-[30px] leading-none text-fg">{props.handle ?? " "}</p>
          <button
            type="button"
            onClick={props.onNewHandle}
            className="flex h-10 items-center rounded-full bg-sunken px-4 text-base text-fg"
          >
            {t("newName")} <span aria-hidden>&nbsp;↻</span>
          </button>
        </div>
        <p className="mt-4 text-[15px] text-muted">{t("nameNote")}</p>
      </Card>

      <ScreenFooter>
        <Button onClick={props.onContinue}>{t("continue")}</Button>
        <button type="button" onClick={props.onHaveWords} className="min-h-11 text-base text-muted">
          {t("haveWords")}
        </button>
      </ScreenFooter>
    </ScreenColumn>
  );
}
