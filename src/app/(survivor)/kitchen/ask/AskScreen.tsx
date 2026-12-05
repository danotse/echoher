"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { confidentialityNotice } from "@/content";
import { CrisisCard, FailsafeScreen, type FailsafeScreenReason } from "@/components/safety";
import { BackLink, Button, Card, Eyebrow, ScreenColumn } from "@/components/ui";
import type { Locale } from "@/i18n/config";
import { checkFailsafe } from "@/lib/ai/failsafe";
import { startSpace } from "@/lib/auth-space";
import { loadConversation, requestPerson, sendMessage, takePersonRequest, triage } from "@/lib/chat/client";
import { useSpace } from "@/lib/crypto";
import { gregorianDayIn, toEthiopian } from "@/lib/ethiopian-date";
import { cn } from "@/lib/utils";

// AI guide + triage (Guide.dc.html).
type Bubble = { key: string; sender: "survivor" | "ai" | "counselor"; body: string };
type Phase = "loading" | "ready" | "offline" | "sessionLost";

function greetingKey(): "morning" | "afternoon" | "evening" {
  const hour = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: "Africa/Addis_Ababa" }).format(new Date()));
  return hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
}

let bubbleSeq = 0;
const nextKey = () => `b${++bubbleSeq}`;

export function AskScreen() {
  const { settings } = useSpace();
  if (!settings) return null;
  // Safety rule 14: no AI chat under 18.
  if (!settings.adult) return <MinorView />;
  return <Chat handle={settings.handle} kept={settings.kept} />;
}

function Chat({ handle, kept }: { handle: string; kept: boolean }) {
  const t = useTranslations("ask");
  const locale = useLocale() as Locale;
  const [phase, setPhase] = useState<Phase>("loading");
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [thinking, setThinking] = useState(false);
  const [urgent, setUrgent] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [failsafe, setFailsafe] = useState<FailsafeScreenReason | null>(null);
  const [personBusy, setPersonBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [greeting] = useState(greetingKey);
  const endRef = useRef<HTMLDivElement>(null);

  const askForPerson = useCallback(async (id: string | null) => {
    setPersonBusy(true);
    const res = await requestPerson(id);
    setPersonBusy(false);
    if (!res) {
      setFailsafe("ai_error");
      return;
    }
    setConversationId(res.conversationId);
    setWaiting(true);
    setUrgent(false);
    setFailsafe(null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!navigator.onLine) return setPhase("offline");
      let loaded = await loadConversation();
      if (!loaded.ok && loaded.error === "unauthorized" && !kept) {
        await startSpace(handle);
        loaded = await loadConversation();
      }
      if (cancelled) return;
      if (!loaded.ok) return setPhase(loaded.error === "unauthorized" ? "sessionLost" : "offline");
      const { view } = loaded;
      setConversationId(view.conversationId);
      setBubbles(view.messages.map((m) => ({ key: `m${m.id}`, sender: m.sender, body: m.body })));
      setWaiting(view.status === "waiting" || view.status === "with_counselor");
      setUrgent(view.riskLevel === "urgent" && view.status === "ai");
      setPhase("ready");
      if (takePersonRequest()) void askForPerson(view.conversationId);
    })();
    return () => {
      cancelled = true;
    };
  }, [handle, kept, askForPerson]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [bubbles, urgent, waiting]);

  // The fail-safe always opens at the top, with the numbers in view.
  useEffect(() => {
    if (failsafe) window.scrollTo({ top: 0 });
  }, [failsafe]);

  // Guide.dc.html puts Exit inside the 80px chat header, higher than on card screens.
  useEffect(() => {
    if (failsafe) return;
    document.documentElement.style.setProperty("--exit-top", "20px");
    return () => {
      document.documentElement.style.removeProperty("--exit-top");
    };
  }, [failsafe]);

  async function send(body: string, quick?: "safe" | "not_safe") {
    const text = body.trim();
    if (!text || thinking) return;
    setNotice(null);
    setDraft("");
    setBubbles((b) => [...b, { key: nextKey(), sender: "survivor", body: text }]);

    // Deterministic fail-safe on her phone too: instant, and it works offline.
    const instant = quick === "not_safe" ? "not_safe" : checkFailsafe(text).hit ? "keyword" : null;
    if (instant) setFailsafe(instant);

    const replyKey = nextKey();
    setThinking(true);
    const outcome = await sendMessage({ conversationId: conversationId ?? undefined, body: text, locale, quick }, (partial) => {
      setBubbles((b) =>
        b.some((x) => x.key === replyKey)
          ? b.map((x) => (x.key === replyKey ? { ...x, body: partial } : x))
          : [...b, { key: replyKey, sender: "ai", body: partial }],
      );
    });
    setThinking(false);

    if (outcome.kind === "unauthorized") return setPhase("sessionLost");
    if (outcome.kind === "rate_limited") return setNotice(t("rateLimited"));
    if (outcome.conversationId) setConversationId(outcome.conversationId);
    if (outcome.kind === "failsafe") {
      setFailsafe(instant ?? outcome.reason);
      setUrgent(true);
      return;
    }
    if (outcome.kind === "handoff") return setWaiting(true);

    const result = await triage(outcome.conversationId);
    // If triage failed, offer a person rather than guess (CLAUDE.md §9).
    if (!result || result.needsHuman) setUrgent(true);
  }

  if (failsafe) {
    return (
      <FailsafeScreen
        reason={failsafe}
        personBusy={personBusy}
        onBack={() => setFailsafe(null)}
        onPerson={() => void askForPerson(conversationId)}
      />
    );
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col">
      <header className="flex h-20 items-center gap-3 border-b border-line-strong px-[18px]">
        <BackLink href="/kitchen" label={t("echo")} />
        <span aria-hidden className="size-11 rounded-full bg-orb-gradient shadow-orb" />
        <div>
          <p className="text-[17px] font-medium leading-tight text-fg">{t("echo")}</p>
          <p className="text-[14px] text-muted">{waiting ? t("withPerson") : thinking ? t("thinking") : t("listening")}</p>
        </div>
      </header>

      <main className="flex flex-1 flex-col gap-3.5 px-4 pb-4 pt-6">
        <div className="text-center">
          <h1 className="font-serif text-[34px] leading-tight text-fg">{t(`greeting.${greeting}`)}</h1>
          {/* NOTE(design-conflict): the design says "Nobody else can see this." Chats are saved on
              our server without her name and a counselor can read them (rule 11). */}
          <p className="mt-1 text-[15px] text-muted">{t("intro")}</p>
        </div>

        {phase === "offline" || phase === "sessionLost" ? (
          <OfflineOrLost phase={phase} />
        ) : (
          <>
            <ol aria-live="polite" className="flex flex-col gap-3.5">
              {bubbles.map((b) => (
                <li
                  key={b.key}
                  className={cn(
                    "max-w-[88%] whitespace-pre-wrap px-[18px] py-4 text-base leading-relaxed text-fg",
                    b.sender === "survivor"
                      ? "self-end rounded-[28px] rounded-br-md bg-accent-soft"
                      : "self-start rounded-[28px] rounded-bl-md bg-surface",
                  )}
                >
                  {b.body}
                </li>
              ))}
            </ol>

            {urgent && !waiting ? (
              <Card glow="honey">
                <Eyebrow tone="honey">{t("urgentEyebrow")}</Eyebrow>
                <p className="mt-1 font-serif text-[26px] leading-tight text-fg">{t("urgentTitle")}</p>
                <div className="mt-4 grid grid-cols-[1.4fr_1fr] gap-2">
                  <button
                    type="button"
                    disabled={personBusy}
                    onClick={() => void askForPerson(conversationId)}
                    className="min-h-11 rounded-full bg-sunken px-4 text-base font-semibold text-accent-ink disabled:opacity-50"
                  >
                    {t("requestPerson")}
                  </button>
                  <a
                    href="tel:7711"
                    className="flex min-h-11 items-center justify-center rounded-full bg-accent-gradient px-4 text-base font-semibold text-on-accent"
                  >
                    {t("call7711")}
                  </a>
                </div>
              </Card>
            ) : null}

            {waiting ? <WaitingCard locale={locale} /> : null}
            {notice ? <p role="status" className="text-center text-[15px] text-accent-ink">{notice}</p> : null}
            <div ref={endRef} />
          </>
        )}
      </main>

      {phase === "ready" ? (
        <footer className="sticky bottom-0 bg-bg px-4 pb-5 pt-2">
          {!waiting ? (
            <div className="mb-2.5 flex gap-2.5">
              <button
                type="button"
                disabled={thinking}
                onClick={() => void send(t("safeForNow"), "safe")}
                className="min-h-11 rounded-full border border-border bg-hero px-4 text-base text-fg"
              >
                {t("safeForNow")}
              </button>
              <button
                type="button"
                onClick={() => void send(t("notSafe"), "not_safe")}
                className="min-h-11 rounded-full border border-border bg-hero px-4 text-base text-fg"
              >
                {t("notSafe")}
              </button>
            </div>
          ) : null}
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              void send(draft);
            }}
            className="flex items-center gap-2 rounded-full bg-surface p-1.5 pl-5"
          >
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={t("placeholder")}
              aria-label={t("placeholder")}
              maxLength={4000}
              autoComplete="off"
              className="min-w-0 flex-1 bg-transparent text-base text-fg placeholder:text-muted focus:outline-none"
            />
            <button
              type="submit"
              disabled={thinking || !draft.trim()}
              className="h-11 shrink-0 rounded-full bg-accent-gradient px-5 text-base font-semibold text-on-accent disabled:opacity-60"
            >
              {t("send")}
            </button>
          </form>
        </footer>
      ) : null}
    </div>
  );
}

/** Shown once she asks for a person: the confidentiality notice before any counselor message (§7). */
function WaitingCard({ locale }: { locale: Locale }) {
  const t = useTranslations("ask");
  const common = useTranslations("common");
  const notice = confidentialityNotice[locale];
  // She sees Ethiopian dates everywhere (CLAUDE.md §5).
  const reviewed = toEthiopian(gregorianDayIn(new Date(`${notice.reviewedAt}T12:00:00Z`)));
  const months = common.raw("calendar.months") as string[];
  return (
    // TODO(design): the live-counselor screen (Counselor.dc.html) replaces this once built.
    <Card glow="purple">
      <Eyebrow tone="purple">{t("waitingEyebrow")}</Eyebrow>
      <p className="mt-1 font-serif text-[26px] leading-tight text-fg">{t("waitingTitle")}</p>
      <p className="mt-3 text-base font-semibold text-fg">{t("noRealNames")}</p>
      <p className="mt-3 text-[15px] font-semibold text-fg">{notice.title}</p>
      <p className="mt-1 text-[15px] text-muted">{notice.notice}</p>
      <ul className="mt-2 list-disc pl-5 text-[15px] text-muted">
        {notice.limits.map((limit) => (
          <li key={limit}>{limit}</li>
        ))}
      </ul>
      <p className="mt-3 text-[13px] text-muted">{t("reviewed", { reviewer: notice.reviewer, date: `${months[reviewed.month - 1]} ${reviewed.day}, ${reviewed.year}` })}</p>
    </Card>
  );
}

function OfflineOrLost({ phase }: { phase: "offline" | "sessionLost" }) {
  const t = useTranslations("ask");
  return (
    <>
      <Card glow="slate">
        {phase === "offline" ? (
          <>
            <Eyebrow tone="slate">{t("offline.eyebrow")}</Eyebrow>
            <p className="mt-1 font-serif text-[26px] leading-tight text-fg">{t("offline.heading")}</p>
            <p className="mt-2 text-base text-muted">{t("offline.body")}</p>
          </>
        ) : (
          <>
            <p className="text-base text-fg">{t("sessionLost")}</p>
            <Link href="/kitchen/key" className="mt-3 inline-block text-base font-semibold text-accent-ink">
              {t("comeBack")}
            </Link>
          </>
        )}
      </Card>
      <CrisisCard />
    </>
  );
}

/** Under 18 (safety rule 14): no AI chat; child-protection numbers and a person instead. */
function MinorView() {
  const t = useTranslations("ask");
  const common = useTranslations("common");
  const [state, setState] = useState<"idle" | "busy" | "waiting">("idle");
  const locale = useLocale() as Locale;
  return (
    <ScreenColumn>
      <Card tone="hero" className="pb-8">
        <BackLink href="/kitchen" label={common("back")} />
        <Eyebrow className="mt-8">{t("minor.eyebrow")}</Eyebrow>
        <h1 className="mt-3 font-serif text-[32px] leading-[1.1] text-fg">{t("minor.heading")}</h1>
        <p className="mt-4 text-base leading-relaxed text-muted">{t("minor.body")}</p>
      </Card>
      <CrisisCard />
      {state === "waiting" ? <WaitingCard locale={locale} /> : null}
      <div className="mt-auto flex flex-col gap-3 pt-6">
        {state !== "waiting" ? (
          <Button
            disabled={state === "busy"}
            onClick={async () => {
              setState("busy");
              setState((await requestPerson(null)) ? "waiting" : "idle");
            }}
          >
            {t("minor.person")}
          </Button>
        ) : null}
        <Link href="/kitchen/basics" className="min-h-11 text-center text-base text-muted">
          {t("minor.lessons")}
        </Link>
      </div>
    </ScreenColumn>
  );
}
