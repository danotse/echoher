"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { SimulatedBadge } from "@/components/safety";
import { BackLink, Button, Card, CheckCircle, Eyebrow, PinDots, Row, ScreenColumn, ScreenFooter } from "@/components/ui";
import { useSpace, type TrustedContact } from "@/lib/crypto";
import { PinEditor } from "./PinEditor";

type Pending = { pin?: string; duressPin?: string | null };

/** Duress PIN settings (Duress.dc.html). */
export function DuressSettings() {
  const t = useTranslations("pins");
  const common = useTranslations("common");
  const { settings, hasDuressPin, isCurrentPin, setPins, updateSettings } = useSpace();
  const [editing, setEditing] = useState<"pin" | "duress" | null>(null);
  const [pending, setPending] = useState<Pending>({});
  const [alertContact, setAlertContact] = useState(settings?.alertContact ?? false);
  const [contact, setContact] = useState<TrustedContact>(settings?.trustedContact ?? { name: "", phone: "" });
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");

  if (!settings) return null;

  const duressSet = pending.duressPin === undefined ? hasDuressPin : pending.duressPin !== null;

  if (editing) {
    return (
      <PinEditor
        kind={editing}
        validate={async (pin) => {
          if (editing === "duress") {
            const clashes = pending.pin ? pin === pending.pin : await isCurrentPin(pin);
            return clashes ? t("edit.sameAsPin") : null;
          }
          return pending.duressPin && pin === pending.duressPin ? t("edit.sameAsPin") : null;
        }}
        onDone={(pin) => {
          setPending((p) => (editing === "pin" ? { ...p, pin } : { ...p, duressPin: pin }));
          setState("idle");
          setEditing(null);
        }}
        onRemove={
          editing === "duress" && duressSet
            ? () => {
                setPending((p) => ({ ...p, duressPin: null }));
                setState("idle");
                setEditing(null);
              }
            : undefined
        }
        onCancel={() => setEditing(null)}
      />
    );
  }

  async function save() {
    setState("saving");
    await setPins(pending);
    await updateSettings({
      alertContact,
      // Simulated feature: the contact stays encrypted on this phone and nothing is ever sent.
      trustedContact: alertContact && (contact.name || contact.phone) ? contact : null,
    });
    setPending({});
    setState("saved");
  }

  return (
    <ScreenColumn>
      <Card tone="hero" className="pb-8">
        <BackLink href="/kitchen" label={common("back")} />
        <Eyebrow className="mt-8">{t("eyebrow")}</Eyebrow>
        <h1 className="mt-3 font-serif text-[32px] leading-[1.1] text-fg">{t("heading")}</h1>
      </Card>

      <Card className="py-1">
        <button type="button" className="block w-full text-left" onClick={() => setEditing("pin")}>
          <Row label={t("yourPin")} sub={t("yourPinSub")} value={<PinDots />} />
        </button>
        <button type="button" className="block w-full text-left" onClick={() => setEditing("duress")}>
          <Row
            label={t("duressPin")}
            sub={t("duressPinSub")}
            value={duressSet ? <PinDots tone="accent" /> : <span className="font-normal text-muted">{t("notSet")}</span>}
          />
        </button>
      </Card>

      <Card glow="purple">
        <Eyebrow tone="purple">{t("whenUsed")}</Eyebrow>
        <ul className="mt-2">
          <li className="flex min-h-14 items-center gap-4 border-b border-line py-3">
            <CheckCircle checked />
            <span className="text-base text-fg">{t("seeCalendar")}</span>
          </li>
          <li className="flex min-h-14 items-center gap-4 border-b border-line py-3">
            <CheckCircle checked />
            <span>
              <span className="block text-base text-fg">{t("silentAlert")}</span>
              {/* NOTE(design-conflict): the design doesn't say the alert needs an open chat; it does. */}
              <span className="block text-[15px] text-muted">{t("silentAlertSub")}</span>
            </span>
          </li>
          <li className="py-3">
            <button
              type="button"
              role="switch"
              aria-checked={alertContact}
              onClick={() => {
                setAlertContact((v) => !v);
                setState("idle");
              }}
              className="flex w-full items-center gap-4 text-left"
            >
              <CheckCircle checked={alertContact} />
              <span className="flex-1">
                <span className="flex items-center gap-2 text-base text-fg">
                  {t("alertSister")} <SimulatedBadge />
                </span>
                <span className="block text-[15px] text-muted">{t("alertSisterSub")}</span>
              </span>
            </button>
            {alertContact ? (
              // TODO(design): no frame for the trusted-contact fields.
              <div className="mt-4 flex flex-col gap-2 pl-10">
                <input
                  value={contact.name}
                  onChange={(e) => setContact((c) => ({ ...c, name: e.target.value }))}
                  placeholder={t("contactName")}
                  aria-label={t("contactName")}
                  autoComplete="off"
                  className="h-12 rounded-tile bg-sunken px-4 text-base text-fg placeholder:text-muted"
                />
                <input
                  value={contact.phone}
                  onChange={(e) => setContact((c) => ({ ...c, phone: e.target.value }))}
                  placeholder={t("contactPhone")}
                  aria-label={t("contactPhone")}
                  inputMode="tel"
                  autoComplete="off"
                  className="h-12 rounded-tile bg-sunken px-4 text-base text-fg placeholder:text-muted"
                />
                <p className="text-[13px] text-muted">{t("simulatedNote")}</p>
              </div>
            ) : null}
          </li>
        </ul>
      </Card>

      <ScreenFooter>
        <p role="status" className="min-h-5 text-[15px] text-green">
          {state === "saved" ? t("saved") : null}
        </p>
        <Button onClick={save} disabled={state === "saving"}>
          {state === "saving" ? t("saving") : t("save")}
        </Button>
      </ScreenFooter>
    </ScreenColumn>
  );
}
