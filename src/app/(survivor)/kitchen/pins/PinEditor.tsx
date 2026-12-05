"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button, Card, Eyebrow, PinPad, ScreenColumn } from "@/components/ui";

// TODO(design): no frame for changing a PIN; built from the Duress hero card + PinPad.
export function PinEditor({
  kind,
  validate,
  onDone,
  onCancel,
  onRemove,
}: {
  kind: "pin" | "duress";
  /** Returns an error message, or null if the PIN is acceptable. */
  validate: (pin: string) => Promise<string | null>;
  onDone: (pin: string) => void;
  onCancel: () => void;
  onRemove?: () => void;
}) {
  const t = useTranslations("pins");
  const common = useTranslations("common");
  const [first, setFirst] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const [busy, setBusy] = useState(false);

  async function onPin(pin: string) {
    setResetKey((k) => k + 1);
    if (first === null) {
      setBusy(true);
      const problem = await validate(pin);
      setBusy(false);
      if (problem) {
        setError(problem);
        return;
      }
      setError(null);
      setFirst(pin);
      return;
    }
    if (pin !== first) {
      setError(t("edit.mismatch"));
      setFirst(null);
      return;
    }
    onDone(pin);
  }

  return (
    <ScreenColumn>
      <Card tone="hero" className="pb-8 pt-[72px]">
        <Eyebrow>{kind === "pin" ? t("yourPin") : t("duressPin")}</Eyebrow>
        <h1 className="mt-3 font-serif text-[32px] leading-[1.1] text-fg">
          {first === null ? (kind === "pin" ? t("edit.newPin") : t("edit.newDuress")) : t("edit.confirm")}
        </h1>
      </Card>
      <p role="alert" className="min-h-6 text-center text-[15px] text-accent-ink">
        {error}
      </p>
      <PinPad
        onComplete={onPin}
        disabled={busy}
        resetKey={resetKey}
        tone={kind === "duress" ? "accent" : "ink"}
        deleteLabel={common("deleteDigit")}
        dotsLabel={common("pinDots")}
      />
      <div className="mt-auto flex flex-col gap-3 pt-6">
        {onRemove ? (
          <Button variant="outline" onClick={onRemove}>
            {t("edit.remove")}
          </Button>
        ) : null}
        <button type="button" onClick={onCancel} className="min-h-11 text-base text-muted">
          {common("cancel")}
        </button>
      </div>
    </ScreenColumn>
  );
}
