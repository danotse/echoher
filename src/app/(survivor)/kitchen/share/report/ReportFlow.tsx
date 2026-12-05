"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { FailsafeScreen, SimulatedBadge } from "@/components/safety";
import { BackLink, Button, Card, Chip, Eyebrow, Row, ScreenColumn, ScreenFooter } from "@/components/ui";
import type { Locale } from "@/i18n/config";
import { startSpace } from "@/lib/auth-space";
import {
  AbuseTypeSchema,
  CreateReportResponseSchema,
  ETHIOPIAN_REGIONS,
  OrganizationSummarySchema,
  PerpetratorSchema,
  REPORT_FIELDS,
  ReportAnswersSchema,
  ReportWantSchema,
  ReportWhenSchema,
  type OrganizationSummary,
  type ReportAnswers,
  type ReportField,
} from "@/lib/contracts";
import { useSpace } from "@/lib/crypto";
import { useSealedMap } from "@/lib/crypto/useSealedMap";
import { useReferralCodes } from "@/lib/referral/codes";
import { cn } from "@/lib/utils";
import { PolicePack } from "./PolicePack";

// Secure Report, her side (CLAUDE.md §1 "Get help", track requirement "secure reporting").
// TODO(design): no frame; built from the Consent.dc.html and Referral.dc.html card styles.

type Step = "form" | "danger" | "recipient" | "sent" | "pack";
const DRAFT_KEY = "draft";
const empty: ReportAnswers = {
  abuseTypes: [],
  when: null,
  who: null,
  region: null,
  dangerNow: false,
  wants: [] as unknown as ReportAnswers["wants"],
  hasEvidence: false,
};

function toggle<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

type Draft = ReturnType<typeof useSealedMap>;

function draftAnswers(draft: Draft): ReportAnswers | null {
  const raw = draft.values[DRAFT_KEY];
  if (!raw) return null;
  try {
    const parsed = ReportAnswersSchema.partial().safeParse(JSON.parse(raw));
    return parsed.success ? { ...empty, ...parsed.data } : null;
  } catch {
    return null;
  }
}

type Proposal = { proposalId: string; organizationId: string };

export function ReportFlow({ proposal }: { proposal?: Proposal }) {
  // Her draft is encrypted on this phone only, never on the server until she sends.
  const draft = useSealedMap("rdraft");
  if (!draft.ready) return <div className="flex-1 bg-bg" />;
  return <ReportSteps key={proposal?.proposalId ?? "new"} draft={draft} proposal={proposal} />;
}

function ReportSteps({ draft, proposal }: { draft: Draft; proposal?: Proposal }) {
  const t = useTranslations("report");
  const locale = useLocale() as Locale;
  const { settings } = useSpace();
  const { remember } = useReferralCodes();
  const [step, setStep] = useState<Step>("form");
  const [answers, setAnswers] = useState<ReportAnswers>(() => draftAnswers(draft) ?? empty);
  const [notice, setNotice] = useState<string | null>(() => (draftAnswers(draft) ? t("draftLoaded") : null));
  const [sent, setSent] = useState<{ code: string; organization: OrganizationSummary } | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [step]);

  if (step === "danger") {
    return <FailsafeScreen reason="manual" onBack={() => setStep("form")} onPerson={() => setStep("form")} />;
  }
  if (step === "pack") return <PolicePack answers={answers} onBack={() => setStep(sent ? "sent" : "form")} />;
  if (step === "sent" && sent) {
    return (
      <ScreenColumn>
        <Card tone="hero" className="pb-8">
          <BackLink href="/kitchen" label={t("title")} />
          <Eyebrow tone="green" className="mt-8">{t("sent.eyebrow")}</Eyebrow>
          <h1 className="mt-3 font-serif text-[32px] leading-[1.1] text-fg">{t("sent.heading")}</h1>
          <p className="mt-4 text-base text-muted">{sent.organization.name}</p>
        </Card>
        <Card glow="accent">
          <Eyebrow>{t("sent.codeLabel")}</Eyebrow>
          <p className="mt-3 font-mono text-[28px] tracking-wider text-fg">{sent.code}</p>
          <p className="mt-3 text-[15px] text-muted">{t("sent.codeNote")}</p>
        </Card>
        <ScreenFooter>
          <Link href="/kitchen/share/reports" className="flex min-h-[52px] w-full items-center justify-center rounded-full bg-accent-gradient text-base font-semibold text-on-accent">
            {t("sent.myReports")}
          </Link>
          <button type="button" onClick={() => setStep("pack")} className="min-h-11 text-base text-muted">
            {t("pack.open")}
          </button>
        </ScreenFooter>
      </ScreenColumn>
    );
  }
  if (step === "recipient") {
    return (
      <Recipient
        proposal={proposal}
        answers={answers}
        locale={locale}
        onBack={() => setStep("form")}
        onSent={async (code, organization, reportId) => {
          await remember(reportId, code);
          await draft.remove(DRAFT_KEY);
          setSent({ code, organization });
          setStep("sent");
        }}
        ensureSession={async () => {
          if (settings && !settings.kept) await startSpace(settings.handle);
        }}
      />
    );
  }

  const chipGroup = <T extends string>(values: readonly T[], selected: (v: T) => boolean, onPick: (v: T) => void, label: (v: T) => string) => (
    <div className="mt-3 flex flex-wrap gap-2">
      {values.map((v) => (
        <Chip key={v} selected={selected(v)} onClick={() => onPick(v)}>
          {label(v)}
        </Chip>
      ))}
    </div>
  );

  return (
    <ScreenColumn>
      <Card tone="hero" className="pb-8">
        <BackLink href="/kitchen" label={t("title")} />
        <Eyebrow className="mt-8">{t("eyebrow")}</Eyebrow>
        <h1 className="mt-3 font-serif text-[32px] leading-[1.1] text-fg">{t("heading")}</h1>
        <p className="mt-4 text-base leading-relaxed text-muted">{t("body")}</p>
      </Card>

      <Card glow="accent">
        <Eyebrow>{t("sections.danger")}</Eyebrow>
        {chipGroup(
          ["yes", "no"] as const,
          (v) => (v === "yes") === answers.dangerNow,
          (v) => {
            setAnswers((a) => ({ ...a, dangerNow: v === "yes" }));
            // Safety first: "yes" shows the fail-safe numbers before anything else.
            if (v === "yes") setStep("danger");
          },
          (v) => t(v),
        )}
      </Card>

      <Card>
        <Eyebrow tone="purple">{t("sections.abuse")}</Eyebrow>
        {chipGroup(AbuseTypeSchema.options, (v) => answers.abuseTypes.includes(v), (v) => setAnswers((a) => ({ ...a, abuseTypes: toggle(a.abuseTypes, v) })), (v) => t(`abuseTypes.${v}`))}
      </Card>
      <Card>
        <Eyebrow tone="slate">{t("sections.when")}</Eyebrow>
        {chipGroup(ReportWhenSchema.options, (v) => answers.when === v, (v) => setAnswers((a) => ({ ...a, when: a.when === v ? null : v })), (v) => t(`when.${v}`))}
      </Card>
      <Card>
        <Eyebrow tone="slate">{t("sections.who")}</Eyebrow>
        {chipGroup(PerpetratorSchema.options, (v) => answers.who === v, (v) => setAnswers((a) => ({ ...a, who: a.who === v ? null : v })), (v) => t(`who.${v}`))}
      </Card>
      <Card>
        <Eyebrow tone="slate">{t("sections.region")}</Eyebrow>
        {chipGroup(ETHIOPIAN_REGIONS, (v) => answers.region === v, (v) => setAnswers((a) => ({ ...a, region: a.region === v ? null : v })), (v) => t(`regions.${v}`))}
      </Card>
      <Card glow="green">
        <Eyebrow tone="green">{t("sections.wants")}</Eyebrow>
        {chipGroup(ReportWantSchema.options, (v) => answers.wants.includes(v), (v) => setAnswers((a) => ({ ...a, wants: toggle(a.wants, v) as ReportAnswers["wants"] })), (v) => t(`wants.${v}`))}
      </Card>
      <Card>
        <Eyebrow tone="slate">{t("sections.evidence")}</Eyebrow>
        {chipGroup(["yes", "no"] as const, (v) => (v === "yes") === answers.hasEvidence, (v) => setAnswers((a) => ({ ...a, hasEvidence: v === "yes" })), (v) => t(v))}
        <p className="mt-3 text-[15px] text-muted">{t("evidenceNote")}</p>
      </Card>

      <ScreenFooter>
        <p role="status" className="min-h-6 text-center text-[15px] text-green">{notice}</p>
        <Button
          onClick={() => {
            if (answers.wants.length === 0) return setNotice(t("needWant"));
            setNotice(null);
            setStep("recipient");
          }}
        >
          {t("continue")}
        </Button>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={async () => {
              await draft.set(DRAFT_KEY, JSON.stringify(answers));
              setNotice(t("draftSaved"));
            }}
            className="min-h-11 rounded-full border border-border bg-hero px-4 text-base text-fg"
          >
            {t("saveDraft")}
          </button>
          <button type="button" onClick={() => setStep("pack")} className="min-h-11 rounded-full border border-border bg-hero px-4 text-base text-fg">
            {t("pack.open")}
          </button>
        </div>
      </ScreenFooter>
    </ScreenColumn>
  );
}

function Recipient({
  proposal,
  answers,
  locale,
  onBack,
  onSent,
  ensureSession,
}: {
  answers: ReportAnswers;
  locale: Locale;
  proposal?: Proposal;
  onBack: () => void;
  onSent: (code: string, organization: OrganizationSummary, reportId: string) => Promise<void>;
  ensureSession: () => Promise<void>;
}) {
  const t = useTranslations("report");
  const [orgs, setOrgs] = useState<OrganizationSummary[] | null>(null);
  const [chosen, setChosen] = useState<string | null>(proposal?.organizationId ?? null);
  // Every field starts on except "in danger now" (she can switch any of them off).
  const [shared, setShared] = useState<Set<ReportField>>(() => new Set(proposal ? [] : REPORT_FIELDS.filter((f) => f !== "dangerNow")));
  const [state, setState] = useState<"idle" | "sending" | "failed">("idle");
  // Why it did not send, so she is never left with a button that "does nothing".
  const [problem, setProblem] = useState<"chooseFirst" | "rateLimited" | "session" | "failed" | null>(null);
  const orgList = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    void fetch(`/api/reports/organizations?locale=${locale}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((json: { organizations?: unknown[] }) => {
        if (!active) return;
        const list = (json.organizations ?? []).map((o) => OrganizationSummarySchema.parse(o));
        setOrgs(proposal ? list.filter((org) => org.id === proposal.organizationId) : list);
      })
      .catch(() => active && setOrgs([]));
    return () => {
      active = false;
    };
  }, [locale, proposal]);

  const value = (field: ReportField): string => {
    switch (field) {
      case "abuseTypes":
        return answers.abuseTypes.map((v) => t(`abuseTypes.${v}`)).join(", ") || "—";
      case "when":
        return answers.when ? t(`when.${answers.when}`) : "—";
      case "who":
        return answers.who ? t(`who.${answers.who}`) : "—";
      case "region":
        return answers.region ? t(`regions.${answers.region}`) : "—";
      case "dangerNow":
        return answers.dangerNow ? t("yes") : t("no");
      case "hasEvidence":
        return answers.hasEvidence ? t("yes") : t("no");
    }
  };

  async function send() {
    const organization = orgs?.find((o) => o.id === chosen);
    if (!organization) {
      setProblem("chooseFirst");
      orgList.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setProblem(null);
    setState("sending");
    const body = JSON.stringify({ organizationId: organization.id, answers, shared: [...shared], locale, proposalId: proposal?.proposalId });
    const post = () => fetch("/api/reports", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body });
    try {
      let res = await post();
      if (res.status === 401) {
        await ensureSession();
        res = await post();
      }
      const parsed = CreateReportResponseSchema.safeParse(await res.json().catch(() => null));
      if (!res.ok || !parsed.success) {
        setProblem(res.status === 429 ? "rateLimited" : res.status === 401 ? "session" : "failed");
        return setState("failed");
      }
      await onSent(parsed.data.code, organization, parsed.data.reportId);
    } catch {
      setProblem("failed");
      setState("failed");
    }
  }

  return (
    <ScreenColumn>
      <Card tone="hero" className="pb-8">
        <button type="button" onClick={onBack} aria-label={t("recipient.back")} className="flex size-10 items-center justify-center rounded-full bg-surface text-lg text-fg">
          ←
        </button>
        <Eyebrow className="mt-8">{t("recipient.eyebrow")}</Eyebrow>
        <h1 className="mt-3 font-serif text-[32px] leading-[1.1] text-fg">{t("recipient.heading")}</h1>
      </Card>

      {orgs === null ? null : orgs.length === 0 ? (
        <Card><p className="text-base text-fg">{t("recipient.none")}</p></Card>
      ) : (
        <div ref={orgList} role="radiogroup" aria-label={t("recipient.heading")} className="flex flex-col gap-2.5">
          {orgs.map((o) => (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={chosen === o.id}
              onClick={() => {
                setChosen(o.id);
                setProblem(null);
              }}
              className={cn("flex items-center justify-between gap-3 rounded-card border-2 bg-surface p-4 text-left", chosen === o.id ? "border-accent" : "border-transparent")}
            >
              <span>
                <span className="block font-serif text-xl text-fg">{o.name}</span>
                <span className="block text-[13px] text-muted">{t(`orgTypes.${o.type}`)}</span>
              </span>
              {o.isDemo ? <SimulatedBadge /> : null}
            </button>
          ))}
        </div>
      )}

      <Card glow="purple" className="pb-2">
        <Eyebrow tone="purple">{t("recipient.willReceive")}</Eyebrow>
        <div className="mt-1">
          <Row muted label={t("fields.wants")} value={<span>{answers.wants.map((v) => t(`wants.${v}`)).join(", ")} <span className="font-normal text-muted">· {t("recipient.always")}</span></span>} />
          {REPORT_FIELDS.map((field) => (
            <button key={field} type="button" role="switch" aria-checked={shared.has(field)} className="block w-full text-left"
              onClick={() => setShared((s) => {
                const next = new Set(s);
                if (next.has(field)) next.delete(field);
                else next.add(field);
                return next;
              })}>
              <Row
                muted
                label={t(`fields.${field}`)}
                value={shared.has(field) ? <span className="text-fg">{value(field)}</span> : <span className="font-normal text-muted line-through">{t("recipient.off")}</span>}
              />
            </button>
          ))}
        </div>
        <p className="mb-3 mt-2 text-[15px] text-muted">{t("recipient.neverSent")}</p>
      </Card>

      <ScreenFooter>
        <p role="alert" className="min-h-6 text-center text-[15px] text-accent-ink">{problem ? t(`recipient.problems.${problem}`) : null}</p>
        <Button onClick={send} disabled={state === "sending"}>
          {state === "sending" ? t("recipient.sending") : t("recipient.send")}
        </Button>
      </ScreenFooter>
    </ScreenColumn>
  );
}
