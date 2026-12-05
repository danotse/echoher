"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { FailsafeScreen } from "@/components/safety";
import { BackLink, Card, Eyebrow } from "@/components/ui";
import { checkFailsafe } from "@/lib/ai/failsafe";
import { pollMessages, sendMessage, sendToCounselor } from "@/lib/chat/client";
import type { Locale } from "@/i18n/config";
import type { ChatMessage, SharedChoices } from "@/lib/contracts";
import { useSpace } from "@/lib/crypto";
import { cn } from "@/lib/utils";

export const POLL_MS = 2000;

/**
 * Live counselor, her side (Counselor.dc.html). Polls every 2 s; shows only the part of the
 * conversation from her handoff on, the facts she agreed to share, and her quick links.
 */
export function LiveChat({
  conversationId,
  shared,
  sharedAt,
  messages: initialMessages,
  onEnded,
}: {
  conversationId: string;
  shared: SharedChoices | null;
  /** When she asked for a person; earlier (Echo) messages are not repeated here. */
  sharedAt: string | null;
  /** Messages already loaded; polling continues after the last one. */
  messages: ChatMessage[];
  onEnded: () => void;
}) {
  const t = useTranslations("ask.live");
  const tAsk = useTranslations("ask");
  const common = useTranslations("common");
  const { settings } = useSpace();
  const locale = useLocale() as Locale;
  // Echo's reply while it streams in (before polling picks up the saved message).
  const [echoDraft, setEchoDraft] = useState<string | null>(null);
  // Her message while it is being sent. `afterId` = newest message id when she sent it.
  const [pending, setPending] = useState<Array<{ key: string; body: string; afterId: number }>>([]);
  const [draft, setDraft] = useState("");
  const [sendFailed, setSendFailed] = useState(false);
  const [failsafe, setFailsafe] = useState(false);
  // Every message seen so far, by id; polling only asks for newer ones.
  const store = useRef(new Map(initialMessages.map((m) => [m.id, m])));
  const endRef = useRef<HTMLDivElement>(null);

  const poll = useQuery({
    queryKey: ["live-chat", conversationId],
    queryFn: async () => {
      const lastId = Math.max(0, ...store.current.keys());
      const res = await pollMessages(conversationId, lastId);
      for (const m of res.messages) store.current.set(m.id, m);
      return { ...res, messages: [...store.current.values()] };
    },
    initialData: { messages: initialMessages, status: "waiting" as const, counselorInitial: null },
    initialDataUpdatedAt: 0,
    refetchInterval: POLL_MS,
    refetchIntervalInBackground: false,
    // In memory only; quick exit clears the query cache (app/providers.tsx).
    gcTime: 0,
  });

  const status = poll.data.status;
  const initial = poll.data.counselorInitial;
  const joined = status === "with_counselor" && initial !== null;

  const visible = poll.data.messages
    .filter((m) => !sharedAt || m.createdAt >= sharedAt)
    .sort((a, b) => a.id - b.id);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [visible.length, pending.length, status]);

  // Exit sits inside the 80px header here, as on the Echo screen.
  useEffect(() => {
    if (failsafe) return;
    document.documentElement.style.setProperty("--exit-top", "20px");
    return () => {
      document.documentElement.style.removeProperty("--exit-top");
    };
  }, [failsafe]);

  async function send(event: FormEvent) {
    event.preventDefault();
    const body = draft.trim();
    if (!body) return;
    setDraft("");
    setSendFailed(false);
    // The fail-safe still works with a person here: numbers first, instantly.
    if (checkFailsafe(body).hit) setFailsafe(true);
    const key = `p${Date.now()}`;
    const afterId = Math.max(0, ...store.current.keys());
    setPending((p) => [...p, { key, body, afterId }]);

    // Until a counselor joins, Echo keeps her company (she is never left talking to silence).
    if (!joined) {
      setEchoDraft("");
      const outcome = await sendMessage({ conversationId, body, locale }, (partial) => setEchoDraft(partial));
      await poll.refetch();
      setPending((p) => p.filter((x) => x.key !== key));
      setEchoDraft(null);
      if (outcome.kind === "failsafe") setFailsafe(true);
      else if (outcome.kind === "unauthorized" || outcome.kind === "rate_limited") setSendFailed(true);
      return;
    }

    const res = await sendToCounselor(conversationId, body);
    if (!res) {
      setPending((p) => p.filter((x) => x.key !== key));
      setSendFailed(true);
      setDraft(body);
      return;
    }
    store.current.set(res.message.id, res.message);
    if (res.crisis) setFailsafe(true);
    await poll.refetch();
    setPending((p) => p.filter((x) => x.key !== key));
  }

  if (failsafe) {
    return <FailsafeScreen reason="keyword" onBack={() => setFailsafe(false)} onPerson={() => setFailsafe(false)} />;
  }

  // NOTE(design-conflict): "The elders' meeting" is marriage-specific (CLAUDE.md §1: one path
  // among many, never the default), so it shows only if she chose "At home" or "forced marriage".
  const showElders = settings?.situation === "home" || settings?.situation === "marriage";
  const sharedChips = [
    ...(shared?.facts ?? []),
    ...(shared?.summary ? [t("summaryChip")] : []),
    ...(shared?.transcript ? [t("transcriptChip")] : []),
  ];

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col md:max-w-[720px]">
      <header className="sticky top-0 z-40 flex h-20 items-center gap-3 border-b border-line-strong bg-bg px-[18px] md:px-6">
        <BackLink href="/kitchen" label={common("back")} />
        {joined ? (
          <span aria-hidden className="flex size-11 items-center justify-center rounded-full bg-green font-serif text-2xl text-on-accent">
            {initial}
          </span>
        ) : (
          <span aria-hidden className="size-11 rounded-full bg-orb-gradient shadow-orb" />
        )}
        <div>
          <p className="text-[17px] font-medium leading-tight text-fg">
            {joined ? t("counselor", { initial }) : tAsk("echo")}
          </p>
          <p className={cn("flex items-center gap-1.5 text-[14px]", joined ? "text-green" : "text-muted")}>
            {joined ? <span aria-hidden className="size-1.5 rounded-full bg-green" /> : null}
            {joined ? t("joined") : echoDraft !== null ? tAsk("thinking") : t("waiting")}
          </p>
        </div>
      </header>

      <main className="flex flex-1 flex-col gap-3.5 px-4 pb-4 pt-5">
        <Card glow="accent">
          <Eyebrow>{t("sharedEyebrow")}</Eyebrow>
          {sharedChips.length > 0 ? (
            <ul className="mt-3 flex flex-wrap gap-2">
              {sharedChips.map((chip) => (
                <li key={chip} className="rounded-full bg-sunken px-3 py-2 text-base text-fg">
                  {chip}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-base text-fg">{t("nothingShared")}</p>
          )}
          <p className="mt-3 text-[15px] text-muted">{tAsk("consent.hidden")}</p>
        </Card>

        {!joined && status !== "closed" ? (
          // TODO(design): no frame for the waiting state; built from the shared card style.
          <Card glow="purple">
            <p className="font-serif text-[24px] leading-tight text-fg">{t("waitingTitle")}</p>
            <p className="mt-2 text-[15px] text-muted">{t("waitingBody")}</p>
          </Card>
        ) : null}

        <ol aria-live="polite" className="flex flex-col gap-3.5">
          {visible.map((m) => (
            <li
              key={m.id}
              className={cn(
                "max-w-[88%] whitespace-pre-wrap px-[18px] py-4 text-base leading-relaxed text-fg",
                m.sender === "survivor"
                  ? "self-end rounded-[28px] rounded-br-md bg-accent-soft"
                  : "self-start rounded-[28px] rounded-bl-md bg-surface",
              )}
            >
              {m.body}
            </li>
          ))}
          {/* Once polling brings back her saved message, the "sending" copy disappears (no duplicate). */}
          {pending.filter((p) => !visible.some((m) => m.sender === "survivor" && m.id > p.afterId)).map((p) => (
            <li key={p.key} className="max-w-[88%] self-end rounded-[28px] rounded-br-md bg-accent-soft px-[18px] py-4 text-base text-fg opacity-60">
              {p.body}
            </li>
          ))}
          {echoDraft !== null ? (
            <li className="max-w-[88%] self-start whitespace-pre-wrap rounded-[28px] rounded-bl-md bg-surface px-[18px] py-4 text-base leading-relaxed text-fg">
              {/* Replies in Amharic can take several seconds: show that Echo is answering. */}
              {echoDraft || <span aria-label={tAsk("thinking")} className="tracking-[0.3em] text-muted">…</span>}
            </li>
          ) : null}
        </ol>

        {status === "closed" ? (
          <Card>
            <p className="font-serif text-[24px] leading-tight text-fg">{t("closedTitle")}</p>
            <button type="button" onClick={onEnded} className="mt-3 text-base font-semibold text-accent-ink">
              {t("talkAgain")}
            </button>
          </Card>
        ) : null}
        <div ref={endRef} />
      </main>

      {status !== "closed" ? (
        <footer className="sticky bottom-0 bg-bg px-4 pb-5 pt-2 md:px-6">
          <div className="mb-2.5 flex flex-wrap gap-2.5">
            <Link href="/kitchen/plan" className="flex min-h-11 items-center rounded-full border border-border bg-hero px-4 text-base text-fg">
              {t("safetyPlan")}
            </Link>
            <Link href="/kitchen/share/reports" className="flex min-h-11 items-center rounded-full border border-border bg-hero px-4 text-base text-fg">
              {t("myReports")}
            </Link>
            {showElders ? (
              <Link href="/kitchen/elders" className="flex min-h-11 items-center rounded-full border border-border bg-hero px-4 text-base text-fg">
                {t("elders")}
              </Link>
            ) : null}
          </div>
          {sendFailed ? (
            <p role="alert" className="mb-2 text-center text-[15px] text-accent-ink">
              {t("sendFailed")}
            </p>
          ) : null}
          <form onSubmit={send} className="flex items-center gap-2 rounded-full bg-surface p-1.5 pl-5">
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={joined ? t("placeholder") : t("placeholderWaiting")}
              aria-label={joined ? t("placeholder") : t("placeholderWaiting")}
              maxLength={4000}
              autoComplete="off"
              className="min-w-0 flex-1 bg-transparent text-base text-fg placeholder:text-muted focus:outline-none md:focus-visible:outline-2 md:focus-visible:outline-solid md:focus-visible:outline-offset-2 md:focus-visible:outline-accent-ink"
            />
            <button
              type="submit"
              disabled={!draft.trim()}
              className="h-11 shrink-0 rounded-full bg-accent-gradient px-5 text-base font-semibold text-on-accent disabled:opacity-60"
            >
              {tAsk("send")}
            </button>
          </form>
        </footer>
      ) : null}
    </div>
  );
}
