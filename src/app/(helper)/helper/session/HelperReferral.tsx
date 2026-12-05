"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useState } from "react";
import { registerSensitiveState } from "@/components/safety";
import { Button, Eyebrow, Row, Switch } from "@/components/ui";
import { services } from "@/content";
import { areaIds, areaSchema, type Service } from "@/content/schema";
import type { Locale } from "@/i18n/config";

type Area = Service["area"];
const defaultService = services.find((s) => s.categories.includes("health")) ?? services[0];

/**
 * Optional referral card, made only with her yes. She has no phone and no space, so the card is
 * shown on this screen for her or the helper to show at the service: nothing is sent or saved,
 * and End & wipe clears it. No name is ever a field.
 * TODO(decide): when online, also send it as an encrypted referral with a one-time code
 * (needs a survivor session on the helper's phone, which would tie it to the helper's device).
 */
export function HelperReferral({ signs, locale }: { signs: string[]; locale: Locale }) {
  const t = useTranslations("helper.referral");
  const card = useTranslations("share.card");
  const places = useTranslations("places");
  const serviceField = useId();
  const [serviceId, setServiceId] = useState(defaultService.id);
  const [withSummary, setWithSummary] = useState(signs.length > 0);
  const [withArea, setWithArea] = useState(false);
  const service = services.find((s) => s.id === serviceId) ?? defaultService;
  const [area, setArea] = useState<Area>(service.area);
  const [consent, setConsent] = useState(false);
  const [shown, setShown] = useState(false);
  const summary = signs.length ? new Intl.ListFormat(locale, { type: "unit" }).format(signs) : t("summaryNone");

  useEffect(() => registerSensitiveState(() => {
    setShown(false);
    setConsent(false);
  }), []);

  if (shown) {
    return (
      <section aria-label={card("title")} className="overflow-hidden rounded-card bg-surface">
        <header className="flex items-end justify-between gap-4 bg-danger-gradient px-5 pb-4 pt-5 text-on-accent">
          <div className="min-w-0">
            <Eyebrow tone="on-accent">{card("to")}</Eyebrow>
            <p className="font-serif text-[28px] leading-tight">{service.name[locale]}</p>
          </div>
          <div className="shrink-0 text-right">
            <Eyebrow tone="on-accent">{card("from")}</Eyebrow>
            <p className="text-lg font-semibold">{t("noName")}</p>
          </div>
        </header>
        <div className="px-5 py-1">
          {withSummary && signs.length > 0 && <Row label={t("summary")} sub={summary} />}
          {withArea && <Row label={card("area")} sub={card("areaSub", { area: places(`areas.${area}`) })} />}
          <Row label={t("name")} sub={t("nameOff")} />
        </div>
        <p className="px-5 pb-4 text-[15px] text-muted">{t("local")}</p>
        <div className="px-5 pb-5">
          <Button variant="outline" onClick={() => setShown(false)}>{t("change")}</Button>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby={`${serviceField}-heading`} className="flex flex-col gap-3.5">
      <div className="mt-2 flex flex-col gap-1 px-1.5">
        <Eyebrow tone="purple">{t("eyebrow")}</Eyebrow>
        <h2 id={`${serviceField}-heading`} className="font-serif text-[28px] leading-[1.05] text-fg">{t("heading")}</h2>
      </div>
      <div className="rounded-card bg-surface px-5 py-3">
        <label htmlFor={serviceField} className="text-base font-medium text-fg">{t("service")}</label>
        <select
          id={serviceField}
          value={serviceId}
          onChange={(event) => {
            const next = services.find((s) => s.id === event.target.value);
            if (next) {
              setServiceId(next.id);
              setArea(next.area);
            }
          }}
          className="mb-1 mt-2 h-12 w-full rounded-tile bg-sunken px-4 text-base text-fg"
        >
          {services.map((s) => <option key={s.id} value={s.id}>{s.name[locale]}</option>)}
        </select>
        <Row
          label={<span className="font-medium">{t("summary")}</span>}
          sub={summary}
          value={<Switch checked={withSummary} onChange={setWithSummary} label={t("summary")} disabled={signs.length === 0} />}
        />
        <Row
          label={<span className="font-medium">{card("area")}</span>}
          sub={withArea ? card("areaSub", { area: places(`areas.${area}`) }) : t("areaOff")}
          value={<Switch checked={withArea} onChange={setWithArea} label={card("area")} />}
        />
        {withArea && (
          // City only, picked by hand; never GPS (safety rule 13).
          <select
            aria-label={card("areaChoose")}
            value={area}
            onChange={(event) => setArea(areaSchema.safeParse(event.target.value).data ?? area)}
            className="mb-3 h-12 w-full rounded-tile bg-sunken px-4 text-base text-fg"
          >
            {areaIds.map((id) => <option key={id} value={id}>{places(`areas.${id}`)}</option>)}
          </select>
        )}
        <Row
          label={<span className="font-medium">{t("name")}</span>}
          sub={t("nameOff")}
          value={<Switch checked={false} label={t("name")} disabled />}
        />
      </div>
      <div className="rounded-card bg-surface px-5 py-1">
        <Row
          label={t("consent")}
          value={<Switch checked={consent} onChange={setConsent} label={t("consent")} />}
        />
      </div>
      <Button disabled={!consent} onClick={() => setShown(true)}>{t("show")}</Button>
    </section>
  );
}
