"use client";

import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { CrisisCard } from "@/components/safety";
import { BackLink, Button, Eyebrow, Row, ScreenColumn, ScreenFooter, Switch } from "@/components/ui";
import { services } from "@/content";
import { areaIds, areaSchema, type Service } from "@/content/schema";
import { isLocale } from "@/i18n/config";
import { loadConversation } from "@/lib/chat/client";
import type { ReferralCard as Card } from "@/lib/contracts";
import { useSpace } from "@/lib/crypto";
import { listMine, sendCard } from "@/lib/referral/client";
import { useReferralCodes } from "@/lib/referral/codes";
import { SentCode } from "./SentCode";

type Area = Service["area"];
type Stage = "idle" | "sending" | "failed" | "offline";

/**
 * Referral card (Referral.dc.html): she switches on exactly what the service sees, then the
 * card is encrypted on her phone with a one-time code and only ciphertext is sent.
 * `?service=<id>` starts a new referral; `?proposal=<id>` approves one her counselor proposed.
 */
export function ReferralCard() {
  const t = useTranslations("share.card");
  const common = useTranslations("common");
  const tPlaces = useTranslations("places");
  const appLocale = useLocale();
  const locale = isLocale(appLocale) ? appLocale : "am";
  const router = useRouter();
  const params = useSearchParams();
  const proposalId = params.get("proposal");
  const { settings, status } = useSpace();
  const { remember } = useReferralCodes();

  // A counselor's proposal: her own row, still waiting for her approval.
  const proposal = useQuery({
    queryKey: ["referrals", settings?.handle],
    queryFn: ({ signal }) => listMine(signal),
    enabled: Boolean(proposalId) && status === "open",
    gcTime: 0,
    retry: false,
    select: (list) => list.find((r) => r.referralId === proposalId && r.status === "proposed") ?? null,
  });
  const serviceId = proposalId ? proposal.data?.serviceId : params.get("service");
  const service = services.find((s) => s.id === serviceId);

  const [summary, setSummary] = useState("");
  const [children, setChildren] = useState("");
  const [area, setArea] = useState<Area | null>(null);
  const [phone, setPhone] = useState("");
  const [on, setOn] = useState({ summary: true, children: true, area: true, phone: false });
  const [stage, setStage] = useState<Stage>("idle");
  const [sent, setSent] = useState<string | null>(null);

  // Summary: the counselor's proposal, else the facts she already chose to share in the chat.
  useEffect(() => {
    if (proposalId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- prefill from the loaded proposal
      if (proposal.data?.proposedSummary) setSummary(proposal.data.proposedSummary);
      return;
    }
    let cancelled = false;
    void loadConversation().then((loaded) => {
      const facts = loaded.ok ? loaded.view.shared?.facts ?? [] : [];
      if (!cancelled && facts.length) setSummary((current) => current || facts.join(", "));
    });
    return () => {
      cancelled = true;
    };
  }, [proposalId, proposal.data]);

  const handle = settings?.handle ?? "";
  const chosenArea = area ?? service?.area ?? null;
  const backHref = "/kitchen/share";

  if (!settings) return null;
  if (sent && service) return <SentCode code={sent} serviceName={service.name[locale]} />;

  if (!service) {
    const loading = proposalId !== null && proposal.isPending;
    return (
      <ScreenColumn>
        <BackLink href={backHref} label={common("back")} />
        {loading ? null : <p className="mt-6 text-base text-fg">{t("notFound")}</p>}
      </ScreenColumn>
    );
  }

  async function send() {
    if (!service) return;
    if (!navigator.onLine) return setStage("offline");
    setStage("sending");
    const card: Card = {
      v: 1,
      serviceId: service.id,
      handle,
      createdAt: new Date().toISOString(),
      ...(on.summary && summary.trim() ? { summary: summary.trim() } : {}),
      ...(on.children && children.trim() ? { children: children.trim() } : {}),
      ...(on.area && chosenArea ? { area: tPlaces(`areas.${chosenArea}`) } : {}),
      ...(on.phone && phone.trim() ? { phone: phone.trim() } : {}),
    };
    const result = await sendCard(card, proposalId ?? undefined);
    if (!result.ok) return setStage(navigator.onLine ? "failed" : "offline");
    // The code stays on her phone only, encrypted with her PIN key.
    await remember(result.referral.referralId, result.code).catch(() => {});
    setSent(result.code);
  }

  const toggle = (key: keyof typeof on) => (value: boolean) => setOn((o) => ({ ...o, [key]: value }));

  return (
    <ScreenColumn>
      <BackLink href={backHref} label={common("back")} />
      <Eyebrow tone="purple" className="mt-8">
        {t("eyebrow")}
      </Eyebrow>
      <h1 className="font-serif text-[34px] leading-[1.15] text-fg">{t("heading")}</h1>

      <section aria-label={t("title")} className="mt-2 overflow-hidden rounded-card bg-surface">
        <header className="flex items-end justify-between gap-4 bg-danger-gradient px-5 pb-5 pt-6 text-on-accent">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.14em]">{t("to")}</p>
            <p className="truncate font-serif text-[28px] leading-tight">{service.name[locale]}</p>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-xs font-semibold uppercase tracking-[0.14em]">{t("from")}</p>
            <p className="text-lg font-semibold">{handle}</p>
          </div>
        </header>
        <div className="px-5 py-1">
          <Field
            label={t("summary")}
            sub={hint(summary, t("summaryEmpty"), on.summary && !proposalId)}
            checked={on.summary}
            onChange={toggle("summary")}
          >
            {on.summary && !proposalId ? (
              <TextInput value={summary} onChange={setSummary} placeholder={t("summaryPlaceholder")} max={800} />
            ) : null}
          </Field>
          <Field
            label={t("children")}
            sub={hint(children, t("childrenEmpty"), on.children)}
            checked={on.children}
            onChange={toggle("children")}
          >
            {on.children ? (
              <TextInput value={children} onChange={setChildren} placeholder={t("childrenPlaceholder")} max={200} />
            ) : null}
          </Field>
          <Field
            label={t("area")}
            sub={chosenArea ? t("areaSub", { area: tPlaces(`areas.${chosenArea}`) }) : ""}
            checked={on.area}
            onChange={toggle("area")}
          >
            {on.area ? (
              // City only, picked by her; never GPS (safety rule 13).
              <select
                aria-label={t("areaChoose")}
                value={chosenArea ?? ""}
                onChange={(e) => setArea(areaSchema.safeParse(e.target.value).data ?? null)}
                className="mb-4 h-12 w-full rounded-tile bg-sunken px-4 text-base text-fg"
              >
                {areaIds.map((id) => (
                  <option key={id} value={id}>
                    {tPlaces(`areas.${id}`)}
                  </option>
                ))}
              </select>
            ) : null}
          </Field>
          <Field
            label={t("phone")}
            sub={on.phone ? hint(phone, t("phoneOnEmpty"), true) : t("phoneOff")}
            checked={on.phone}
            onChange={toggle("phone")}
          >
            {on.phone ? (
              <TextInput value={phone} onChange={setPhone} placeholder={t("phonePlaceholder")} max={32} tel />
            ) : null}
          </Field>
          {/* Her name is never a field on the card: the switch is locked off. */}
          <Field label={t("name")} sub={t("nameOff", { handle })} checked={false} disabled />
        </div>
      </section>

      <p className="px-1 text-[15px] text-muted">{t("expires")}</p>
      <p className="px-1 text-[15px] text-muted">{t("encrypted")}</p>

      {stage === "failed" || stage === "offline" ? (
        <div className="flex flex-col gap-3">
          <p role="alert" className="px-1 text-base text-fg">
            {t(stage)}
          </p>
          <CrisisCard />
        </div>
      ) : null}

      <ScreenFooter>
        <div className="flex w-full gap-3">
          <button
            type="button"
            onClick={() => router.push(backHref)}
            className="flex min-h-[52px] flex-[0.62] items-center justify-center rounded-full bg-surface px-5 text-base text-fg"
          >
            {t("notNow")}
          </button>
          <Button className="flex-1" onClick={send} disabled={stage === "sending"}>
            {stage === "sending" ? t("sending") : proposalId ? t("approve") : t("send")}
          </Button>
        </div>
      </ScreenFooter>
    </ScreenColumn>
  );
}

/** Row sub-label: while the input is open it shows only the hint (the value is in the input). */
function hint(value: string, empty: string, editing: boolean): string {
  if (!value) return empty;
  return editing ? "" : value;
}

function Field({
  label,
  sub,
  checked,
  onChange,
  disabled = false,
  children,
}: {
  label: string;
  sub: string;
  checked: boolean;
  onChange?: (value: boolean) => void;
  disabled?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="border-b border-line last:border-b-0">
      <Row
        className="border-b-0"
        label={<span className="font-medium">{label}</span>}
        sub={sub || undefined}
        value={<Switch checked={checked} onChange={onChange} label={label} disabled={disabled} />}
      />
      {children}
    </div>
  );
}

function TextInput({
  value,
  onChange,
  placeholder,
  max,
  tel = false,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  max: number;
  tel?: boolean;
}) {
  // TODO(design): no frame for entering a field's value; uses the Duress contact input style.
  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={placeholder}
      maxLength={max}
      inputMode={tel ? "tel" : undefined}
      autoComplete="off"
      className="mb-4 h-12 w-full rounded-tile bg-sunken px-4 text-base text-fg placeholder:text-muted"
    />
  );
}
