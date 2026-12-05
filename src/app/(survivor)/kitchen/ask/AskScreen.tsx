"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { CrisisCard, FailsafeScreen, type FailsafeScreenReason } from "@/components/safety";
import { BackLink, Button, Card, Eyebrow, ScreenColumn } from "@/components/ui";
import type { Locale } from "@/i18n/config";
import { checkFailsafe } from "@/lib/ai/failsafe";
import { startSpace } from "@/lib/auth-space";
import { loadConversation, sendMessage, takePersonRequest, triage } from "@/lib/chat/client";
import type { ChatMessage, ConversationView, SharedChoices } from "@/lib/contracts";
import { useSpace } from "@/lib/crypto";
import { cn } from "@/lib/utils";
import { ConsentStep } from "./ConsentStep";
import { LiveChat } from "./LiveChat";

// AI guide + triage (Guide.dc.html).
type Bubble = { key: string; sender: "survivor" | "ai" | "counselor"; body: string };
type Phase = "loading" | "ready" | "offline" | "sessionLost";
/** Echo, then (her choice) the consent step, then the live counselor chat. */
type Mode = "ai" | "consent" | "live";
type Live = { conversationId: string; shared: SharedChoices | null; sharedAt: string | null; messages: ChatMessage[] };

function liveFrom(view: ConversationView): Live | null {
  if (!view.conversationId || (view.status !== "waiting" && view.status !== "with_counselor")) return null;
  return { conversationId: view.conversationId, shared: view.shared, sharedAt: view.shared?.sharedAt ?? null, messages: view.messages };
}

/** After a handoff, the server's view (its clock decides which messages are "after sharing"). */
async function loadLive(conversationId: string, shared: SharedChoices): Promise<Live> {
  const loaded = await loadConversation();
  const live = loaded.ok ? liveFrom(loaded.view) : null;
  return live ?? { conversationId, shared, sharedAt: null, messages: [] };
}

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
  const [mode, setMode] = useState<Mode>("ai");
  const [live, setLive] = useState<Live | null>(null);
  const [keyFacts, setKeyFacts] = useState<string[]>([]);
  const [failsafe, setFailsafe] = useState<FailsafeScreenReason | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [greeting] = useState(greetingKey);
  const endRef = useRef<HTMLDivElement>(null);

  // "Request a person" always goes through her choices first (rules 7–8).
  const openConsent = useCallback(() => {
    setFailsafe(null);
    setMode("consent");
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
      setUrgent(view.riskLevel === "urgent" && view.status === "ai");
      setPhase("ready");
      const current = liveFrom(view);
      if (current) {
        setLive(current);
        setMode("live");
      } else if (takePersonRequest()) {
        openConsent();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [handle, kept, openConsent]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [bubbles, urgent]);

  // The fail-safe always opens at the top, with the numbers in view.
  useEffect(() => {
    if (failsafe) window.scrollTo({ top: 0 });
  }, [failsafe]);

  // Guide.dc.html puts Exit inside the 80px chat header, higher than on card screens.
  useEffect(() => {
    if (failsafe || mode !== "ai") return;
    document.documentElement.style.setProperty("--exit-top", "20px");
    return () => {
      document.documentElement.style.removeProperty("--exit-top");
    };
  }, [failsafe, mode]);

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
    if (outcome.kind === "handoff") {
      setLive(await loadLive(outcome.conversationId, { facts: [], summary: false, transcript: false }));
      return setMode("live");
    }

    const result = await triage(outcome.conversationId);
    if (result) setKeyFacts(result.keyFacts);
    // If triage failed, offer a person rather than guess (CLAUDE.md §9).
    if (!result || result.needsHuman) setUrgent(true);
  }

  if (mode === "consent") {
    return (
      <ConsentStep
        conversationId={conversationId}
        knownFacts={keyFacts}
        onCancel={() => setMode("ai")}
        onShared={async (id, shared) => {
          setConversationId(id);
          setUrgent(false);
          setLive(await loadLive(id, shared));
          setMode("live");
        }}
      />
    );
  }

  if (mode === "live" && live) {
    return (
      <LiveChat
        {...live}
        onEnded={() => {
          setLive(null);
          setConversationId(null);
          setBubbles([]);
          setKeyFacts([]);
          setMode("ai");
        }}
      />
    );
  }

  if (failsafe) {
    return (
      <FailsafeScreen
        reason={failsafe}
        onBack={() => setFailsafe(null)}
        onPerson={openConsent}
      />
    );
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col md:max-w-[720px]">
      {/* Sticky, so the Exit control always sits on the header, never over her messages. */}
      <header className="sticky top-0 z-40 flex h-20 items-center gap-3 border-b border-line-strong bg-bg px-[18px] md:px-6">
        <BackLink href="/kitchen" label={t("echo")} />
        <span aria-hidden className="size-11 rounded-full bg-orb-gradient shadow-orb" />
        <div>
          <p className="text-[17px] font-medium leading-tight text-fg">{t("echo")}</p>
          <p className="text-[14px] text-muted">{thinking ? t("thinking") : t("listening")}</p>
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

            {urgent ? (
              <Card glow="honey">
                <Eyebrow tone="honey">{t("urgentEyebrow")}</Eyebrow>
                <p className="mt-1 font-serif text-[26px] leading-tight text-fg">{t("urgentTitle")}</p>
                <div className="mt-4 grid grid-cols-[1.4fr_1fr] gap-2">
                  <button
                    type="button"
                    onClick={openConsent}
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

            {notice ? <p role="status" className="text-center text-[15px] text-accent-ink">{notice}</p> : null}
            <div ref={endRef} />
          </>
        )}
      </main>

      {phase === "ready" ? (
        <footer className="sticky bottom-0 bg-bg px-4 pb-5 pt-2 md:px-6">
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
              className="min-w-0 flex-1 bg-transparent text-base text-fg placeholder:text-muted focus:outline-none md:focus-visible:outline-2 md:focus-visible:outline-solid md:focus-visible:outline-offset-2 md:focus-visible:outline-accent-ink"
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
  const [mode, setMode] = useState<"info" | "consent" | "live">("info");
  const [live, setLive] = useState<Live | null>(null);

  // If she already asked for a person, go straight back to that chat.
  useEffect(() => {
    let cancelled = false;
    void loadConversation().then((loaded) => {
      const current = loaded.ok ? liveFrom(loaded.view) : null;
      if (cancelled || !current) return;
      setLive(current);
      setMode("live");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (mode === "consent") {
    return (
      <ConsentStep
        conversationId={null}
        knownFacts={[]}
        onCancel={() => setMode("info")}
        onShared={async (id, shared) => {
          setLive(await loadLive(id, shared));
          setMode("live");
        }}
      />
    );
  }
  if (mode === "live" && live) {
    return (
      <LiveChat
        {...live}
        onEnded={() => {
          setLive(null);
          setMode("info");
        }}
      />
    );
  }

  return (
    <ScreenColumn>
      <Card tone="hero" className="pb-8">
        <BackLink href="/kitchen" label={common("back")} />
        <Eyebrow className="mt-8">{t("minor.eyebrow")}</Eyebrow>
        <h1 className="mt-3 font-serif text-[32px] leading-[1.1] text-fg">{t("minor.heading")}</h1>
        <p className="mt-4 text-base leading-relaxed text-muted">{t("minor.body")}</p>
      </Card>
      <CrisisCard />
      <div className="mt-auto flex flex-col gap-3 pt-6">
        <Button onClick={() => setMode("consent")}>{t("minor.person")}</Button>
        <Link href="/kitchen/basics" className="min-h-11 text-center text-base text-muted">
          {t("minor.lessons")}
        </Link>
      </div>
    </ScreenColumn>
  );
}
