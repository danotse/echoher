"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition, type ReactNode } from "react";
import { writeDisguise, type DisguiseId } from "@/components/safety/disguise";
import { Button, Card, Chip, Eyebrow, PinPad, Rings, ScreenColumn, ScreenFooter } from "@/components/ui";
import { setLocale } from "@/i18n/actions";
import { locales, type Locale } from "@/i18n/config";
import { useSpace } from "@/lib/crypto";
import { generateHandle } from "@/lib/crypto/handle";
import { ethiopianDayOf } from "@/lib/ethiopian-date";
import { cn } from "@/lib/utils";
import { ReturnForm } from "../key/ReturnForm";

type Step = "choose" | "return" | "age" | "pin" | "confirm";

export function SetupFlow() {
  const t = useTranslations("setup");
  const common = useTranslations("common");
  const router = useRouter();
  const { status, create } = useSpace();
  const [step, setStep] = useState<Step>("choose");
  const [disguise, setDisguise] = useState<DisguiseId>("calendar");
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
        disguise={disguise}
        onDisguise={setDisguise}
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

  async function onPin(pin: string) {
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
    setSaving(true);
    await create({ pin, handle: handle ?? generateHandle(), adult, kept });
    writeDisguise(disguise);
    router.replace("/kitchen");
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
  disguise: DisguiseId;
  onDisguise: (d: DisguiseId) => void;
  handle: string | null;
  onNewHandle: () => void;
  onContinue: () => void;
  onHaveWords: () => void;
}) {
  const t = useTranslations("setup");
  const common = useTranslations("common");
  const disguiseT = useTranslations("disguise");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const today = ethiopianDayOf(new Date());
  const monthsGeez = disguiseT.raw("monthsGeez") as string[];
  const months = common.raw("calendar.months") as string[];

  function chooseLocale(next: Locale) {
    startTransition(async () => {
      await setLocale(next);
      router.refresh();
    });
  }

  const tiles: Array<{ id: DisguiseId; title: string; sub: string; preview: ReactNode; previewClass: string }> = [
    {
      id: "calendar",
      title: t("calendar"),
      sub: t("calendarSub"),
      previewClass: "bg-sunken text-fg",
      preview: (
        <>
          <span className="font-serif text-[30px] leading-none">
            {monthsGeez[today.month - 1]} {today.day}
          </span>
          <span className="mt-2 text-[13px]">
            {months[today.month - 1]} {today.year}
          </span>
        </>
      ),
    },
    {
      id: "recipes",
      title: t("recipes"),
      sub: t("recipesSub"),
      previewClass: "bg-honey text-honey-ink",
      preview: (
        <>
          <span className="font-serif text-[30px] leading-none">{t("recipesPreview")}</span>
          <span className="mt-2 text-[13px]">{t("recipesPreviewSub")}</span>
        </>
      ),
    },
  ];

  return (
    <ScreenColumn>
      <Card tone="hero" className="pb-8">
        <StepStatus current={1} />
        <Rings className="mt-7" />
        <h1 className="mt-5 font-serif text-[32px] leading-[1.1] text-fg">{t("title")}</h1>
        <p className="mt-4 text-base leading-relaxed text-muted">{t("body")}</p>
      </Card>

      <div role="radiogroup" aria-label={t("title")} className="grid grid-cols-2 gap-2.5">
        {tiles.map((tile) => {
          const selected = props.disguise === tile.id;
          return (
            <button
              key={tile.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => props.onDisguise(tile.id)}
              className={cn(
                "flex flex-col rounded-card border-2 bg-surface p-4 text-left",
                selected ? "border-accent" : "border-transparent",
              )}
            >
              <span className={cn("flex h-[92px] flex-col items-center justify-center rounded-tile", tile.previewClass)}>
                {tile.preview}
              </span>
              <span className="mt-8 font-serif text-xl text-fg">{tile.title}</span>
              <span className="mt-0.5 text-[13px] text-muted">{tile.sub}</span>
            </button>
          );
        })}
      </div>

      {/* TODO(design): the PNG export shows no language control; built from Card + Chip. */}
      <Card>
        <Eyebrow tone="slate">{t("language")}</Eyebrow>
        <div className="mt-3 flex flex-wrap gap-2">
          {locales.map((l) => (
            <Chip key={l} selected={l === locale} disabled={pending} onClick={() => chooseLocale(l)} lang={l}>
              {common(`languages.${l}`)}
            </Chip>
          ))}
        </div>
      </Card>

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
