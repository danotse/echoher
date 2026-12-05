"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, type FormEvent } from "react";
import { SimulatedBadge } from "@/components/safety";
import { Card, Eyebrow } from "@/components/ui";
import { services } from "@/content";
import { isLocale } from "@/i18n/config";
import type { MyReferral, ReferralMessage } from "@/lib/contracts";
import { useSpace } from "@/lib/crypto";
import { ethiopianDayOf } from "@/lib/ethiopian-date";
import { listMine, pollMessages, sendMessage, withdraw } from "@/lib/referral/client";
import { useReferralCodes } from "@/lib/referral/codes";
import { cn } from "@/lib/utils";

const POLL_MS = 5_000;
const OPEN_STATES = new Set<MyReferral["status"]>(["sent", "accepted", "meeting_booked"]);

/**
 * Her referrals: status, expiry, take it back, her code, and messages from the service.
 * TODO(design): no frame for this list; built from Card + the Row hairline style.
 */
export function MyReferrals() {
  const t = useTranslations("share.mine");
  const { status, settings } = useSpace();
  const query = useQuery({
    queryKey: ["referrals", settings?.handle],
    queryFn: ({ signal }) => listMine(signal),
    enabled: status === "open",
    refetchInterval: POLL_MS,
    gcTime: 0,
    retry: false,
  });
  const { codes } = useReferralCodes();

  return (
    <section aria-labelledby="mine-title" className="mt-4 flex flex-col gap-3">
      <div className="px-1">
        <h2 id="mine-title" className="font-serif text-2xl text-fg">
          {t("title")}
        </h2>
        <p className="mt-1 text-[15px] text-muted">{t("note")}</p>
      </div>
      {query.isPending ? (
        <p className="px-1 text-[15px] text-muted">{t("loading")}</p>
      ) : query.isError && !query.data ? (
        <p className="px-1 text-[15px] text-muted">{t("offline")}</p>
      ) : query.data.length === 0 ? (
        <p className="px-1 text-[15px] text-muted">{t("empty")}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {query.data.map((r) => (
            <li key={r.referralId}>
              <ReferralItem referral={r} code={codes[r.referralId]} checkedAt={query.dataUpdatedAt} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ReferralItem({ referral: r, code, checkedAt }: { referral: MyReferral; code?: string; checkedAt: number }) {
  const t = useTranslations("share.mine");
  const common = useTranslations("common");
  const appLocale = useLocale();
  const locale = isLocale(appLocale) ? appLocale : "am";
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const [open, setOpen] = useState(false);
  const [seenId, setSeenId] = useState<number | null>(null);

  const service = services.find((s) => s.id === r.serviceId);
  const months = common.raw("calendar.months") as string[];
  const expires = ethiopianDayOf(new Date(r.expiresAt));
  // Compared with the time of the last successful check, so render stays pure.
  const expired = Date.parse(r.expiresAt) <= checkedAt;
  const canTakeBack = r.status !== "completed" && r.status !== "withdrawn" && r.status !== "declined";
  const hasNew = !open && r.lastProviderMessageId !== null && r.lastProviderMessageId !== seenId;

  async function takeBack() {
    if (await withdraw(r.referralId)) await queryClient.invalidateQueries({ queryKey: ["referrals"] });
    setConfirming(false);
  }

  return (
    <Card className="py-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-base font-semibold text-fg">{service?.name[locale] ?? r.serviceId}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[15px] text-muted">
            <span className={cn(r.status === "accepted" || r.status === "completed" ? "text-green" : undefined)}>
              {t(`status.${r.status}`)}
            </span>
            {r.status === "meeting_booked" ? <SimulatedBadge /> : null}
            {OPEN_STATES.has(r.status) && !expired ? (
              <span>· {t("expires", { date: `${months[expires.month - 1]} ${expires.day}, ${expires.year}` })}</span>
            ) : null}
          </p>
        </div>
        {hasNew ? (
          <span className="shrink-0 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent-ink">
            {t("newMessage")}
          </span>
        ) : null}
      </div>

      {r.status === "proposed" ? (
        <div className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-3">
          <p className="text-[15px] text-fg">{t("proposed")}</p>
          <Link
            href={`/kitchen/share/card?proposal=${encodeURIComponent(r.referralId)}`}
            className="flex min-h-11 items-center rounded-full bg-accent-gradient px-5 text-base font-semibold text-on-accent"
          >
            {t("review")}
          </Link>
        </div>
      ) : null}

      {showCode && code ? (
        <div className="mt-3 rounded-tile bg-sunken px-4 py-3">
          <Eyebrow tone="muted">{t("codeLabel")}</Eyebrow>
          <p className="mt-1 font-mono text-2xl tracking-[0.12em] text-fg">{code}</p>
        </div>
      ) : null}

      {confirming ? (
        <div role="alertdialog" aria-label={t("takeBack")} className="mt-3 border-t border-line pt-3">
          <p className="text-[15px] text-fg">{t("confirmTakeBack")}</p>
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={takeBack} className="min-h-11 flex-1 rounded-full border-2 border-accent-ink px-4 text-base font-semibold text-accent-ink">
              {t("yesTakeBack")}
            </button>
            <button type="button" onClick={() => setConfirming(false)} className="min-h-11 flex-1 rounded-full bg-sunken px-4 text-base text-fg">
              {common("cancel")}
            </button>
          </div>
        </div>
      ) : r.status !== "proposed" ? (
        <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
          {r.status !== "withdrawn" && r.status !== "declined" ? (
            <SmallButton
              onClick={() => {
                setOpen((o) => !o);
                setSeenId(r.lastProviderMessageId);
              }}
            >
              {open ? t("closeMessages") : t("openMessages")}
            </SmallButton>
          ) : null}
          {code && OPEN_STATES.has(r.status) ? (
            <SmallButton onClick={() => setShowCode((s) => !s)}>{showCode ? t("hideCode") : t("showCode")}</SmallButton>
          ) : null}
          {canTakeBack ? <SmallButton onClick={() => setConfirming(true)}>{t("takeBack")}</SmallButton> : null}
        </div>
      ) : null}

      {open ? <Thread referralId={r.referralId} canReply={r.status !== "withdrawn" && r.status !== "declined"} /> : null}
    </Card>
  );
}

function SmallButton({ onClick, children }: { onClick: () => void; children: string }) {
  return (
    <button type="button" onClick={onClick} className="min-h-11 rounded-full bg-sunken px-4 text-[15px] text-fg">
      {children}
    </button>
  );
}

/** Messages with the service about this referral, polled every 5 s while open. */
function Thread({ referralId, canReply }: { referralId: string; canReply: boolean }) {
  const t = useTranslations("share.mine");
  const [messages, setMessages] = useState<ReferralMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [failed, setFailed] = useState(false);
  const [sending, setSending] = useState(false);
  const lastId = messages.at(-1)?.id ?? 0;

  const query = useQuery({
    queryKey: ["referral-messages", referralId, lastId],
    queryFn: ({ signal }) => pollMessages(referralId, lastId, signal),
    refetchInterval: POLL_MS,
    gcTime: 0,
    retry: false,
  });

  useEffect(() => {
    const fresh = query.data;
    if (!fresh?.length) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- appending polled messages
    setMessages((current) => {
      const known = new Set(current.map((m) => m.id));
      return [...current, ...fresh.filter((m) => !known.has(m.id))];
    });
  }, [query.data]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    const sent = await sendMessage(referralId, body);
    setSending(false);
    if (!sent) return setFailed(true);
    setFailed(false);
    setDraft("");
    setMessages((current) => (current.some((m) => m.id === sent.id) ? current : [...current, sent]));
  }

  return (
    <div className="mt-3 flex flex-col gap-2 border-t border-line pt-3">
      {messages.length === 0 ? (
        <p className="text-[15px] text-muted">{t("noMessages")}</p>
      ) : (
        <ul className="flex flex-col gap-2" aria-live="polite">
          {messages.map((m) => (
            <li
              key={m.id}
              className={cn(
                "max-w-[85%] rounded-tile px-4 py-2.5 text-[15px] leading-relaxed",
                m.sender === "survivor" ? "self-end bg-accent-soft text-fg" : "self-start bg-sunken text-fg",
              )}
            >
              <span className="sr-only">{m.sender === "survivor" ? t("fromYou") : t("fromService")}: </span>
              {m.body}
            </li>
          ))}
        </ul>
      )}
      {canReply ? (
        <form onSubmit={submit} className="mt-1 flex items-center gap-2 rounded-full bg-sunken p-1.5 pl-4">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={t("reply")}
            aria-label={t("reply")}
            maxLength={2000}
            autoComplete="off"
            className="min-w-0 flex-1 bg-transparent text-base text-fg placeholder:text-muted focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !draft.trim()}
            className="h-10 shrink-0 rounded-full bg-accent-gradient px-4 text-[15px] font-semibold text-on-accent disabled:opacity-60"
          >
            {t("send")}
          </button>
        </form>
      ) : null}
      {failed ? (
        <p role="alert" className="text-[15px] text-accent-ink">
          {t("sendFailed")}
        </p>
      ) : null}
    </div>
  );
}
