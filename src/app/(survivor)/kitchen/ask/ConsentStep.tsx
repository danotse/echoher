"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { confidentialityNotice } from "@/content";
import { Button, Card, Chip, Eyebrow, ScreenColumn, ScreenFooter } from "@/components/ui";
import type { Locale } from "@/i18n/config";
import { requestPerson, triage } from "@/lib/chat/client";
import type { SharedChoices } from "@/lib/contracts";
import { gregorianDayIn, toEthiopian } from "@/lib/ethiopian-date";

/**
 * Before a handoff she chooses what the counselor sees and reads the confidentiality notice
 * (CLAUDE.md §7, safety rules 7–8). Nothing is shared until she presses the button.
 * TODO(design): no frame for this step; built from the "Echo shared, with your OK" card in
 * Counselor.dc.html and the Setup card style.
 */
export function ConsentStep({
  conversationId,
  knownFacts,
  onShared,
  onCancel,
}: {
  conversationId: string | null;
  /** Facts from the last triage, if her screen already has them. */
  knownFacts: string[];
  onShared: (conversationId: string, shared: SharedChoices) => void;
  onCancel: () => void;
}) {
  const t = useTranslations("ask.consent");
  const tAsk = useTranslations("ask");
  const common = useTranslations("common");
  const locale = useLocale() as Locale;
  const [facts, setFacts] = useState<string[]>(knownFacts);
  const [selected, setSelected] = useState<Set<string>>(() => new Set(knownFacts));
  const [summary, setSummary] = useState(true);
  const [transcript, setTranscript] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "failed">("idle");
  const hasChat = conversationId !== null;

  // Opens at the top, so she reads her choices from the start.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  // Fresh facts if her screen has none (e.g. she reopened the app or came from the fail-safe).
  useEffect(() => {
    if (!conversationId || knownFacts.length > 0) return;
    let cancelled = false;
    void triage(conversationId).then((result) => {
      if (cancelled || !result) return;
      setFacts(result.keyFacts);
      setSelected(new Set(result.keyFacts));
    });
    return () => {
      cancelled = true;
    };
  }, [conversationId, knownFacts.length]);

  function toggle(fact: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(fact)) next.delete(fact);
      else next.add(fact);
      return next;
    });
  }

  async function confirm() {
    setState("sending");
    const shared: SharedChoices = {
      facts: facts.filter((f) => selected.has(f)),
      summary: hasChat && summary,
      transcript: hasChat && transcript,
    };
    const res = await requestPerson(conversationId, shared);
    if (!res) return setState("failed");
    onShared(res.conversationId, shared);
  }

  const notice = confidentialityNotice[locale];
  const reviewed = toEthiopian(gregorianDayIn(new Date(`${notice.reviewedAt}T12:00:00Z`)));
  const months = common.raw("calendar.months") as string[];

  return (
    <ScreenColumn>
      <Card tone="hero" className="pb-8">
        <button
          type="button"
          onClick={onCancel}
          aria-label={common("back")}
          className="flex size-10 items-center justify-center rounded-full bg-surface text-lg text-fg"
        >
          ←
        </button>
        <Eyebrow className="mt-8">{t("eyebrow")}</Eyebrow>
        <h1 className="mt-3 font-serif text-[32px] leading-[1.1] text-fg">{t("heading")}</h1>
        <p className="mt-4 text-base leading-relaxed text-muted">{t("body")}</p>
      </Card>

      <Card glow="accent">
        <Eyebrow>{t("factsLabel")}</Eyebrow>
        {facts.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {facts.map((fact) => (
              <Chip key={fact} selected={selected.has(fact)} onClick={() => toggle(fact)}>
                {fact}
              </Chip>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-[15px] text-muted">{t("noFacts")}</p>
        )}
        {hasChat ? (
          <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
            <Chip selected={summary} onClick={() => setSummary((v) => !v)}>
              {t("summary")}
            </Chip>
            <Chip selected={transcript} onClick={() => setTranscript((v) => !v)}>
              {t("transcript")}
            </Chip>
          </div>
        ) : null}
        <p className="mt-4 text-[15px] text-muted">{t("hidden")}</p>
      </Card>

      <Card glow="purple">
        <Eyebrow tone="purple">{notice.title}</Eyebrow>
        <p className="mt-3 text-base text-fg">{notice.notice}</p>
        <ul className="mt-3 list-disc pl-5 text-[15px] text-muted">
          {notice.limits.map((limit) => (
            <li key={limit}>{limit}</li>
          ))}
        </ul>
        <p className="mt-3 text-[13px] text-muted">
          {common("reviewedBy", {
            reviewer: notice.reviewer,
            date: `${months[reviewed.month - 1]} ${reviewed.day}, ${reviewed.year}`,
          })}
        </p>
      </Card>

      <ScreenFooter>
        <p role="alert" className="min-h-6 text-center text-[15px] text-accent-ink">
          {state === "failed" ? t("failed") : null}
        </p>
        <Button onClick={confirm} disabled={state === "sending"}>
          {state === "sending" ? t("sending") : t("confirm")}
        </Button>
        {state === "failed" ? (
          <a href="tel:7711" className="min-h-11 text-base font-semibold text-accent-ink">
            {tAsk("call7711")}
          </a>
        ) : null}
      </ScreenFooter>
    </ScreenColumn>
  );
}
