"use client";

import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { SimulatedBadge } from "@/components/safety";
import { Button, Card, Eyebrow, Row } from "@/components/ui";
import { services } from "@/content";
import { isLocale } from "@/i18n/config";
import {
  LookupReferralRequestSchema, LookupReferralResponseSchema,
  type LookupReferralResponse, type ReferralCard, type ReferralMessage, type ReferralStatus,
} from "@/lib/contracts";
import { decryptCard, normalizeCode } from "@/lib/referral/crypto";
import { providerSnapshotSchema, type ProviderAction, type ProviderSnapshot } from "@/lib/referral/provider-contracts";
import { cn } from "@/lib/utils";
import { useSupportDate } from "@/app/(survivor)/kitchen/_support/ui";
import { FormError, StaffField, staffFieldClass } from "../_ui/fields";

type OpenedCard = Pick<LookupReferralResponse, "referralId" | "serviceId" | "status" | "expiresAt"> & {
  code: string;
  card: ReferralCard;
  viewId: string;
};
type Decision = Extract<ProviderAction, { action: "status" }>["status"];

async function post(path: string, data: unknown, signal?: AbortSignal) {
  const timeout = AbortSignal.timeout(12_000);
  return fetch(path, {
    method: "POST",
    cache: "no-store",
    headers: { "content-type": "application/json" },
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    body: JSON.stringify(data),
  });
}

export function ProviderConsole() {
  const t = useTranslations("staff.provider");
  const [input, setInput] = useState("");
  const [opened, setOpened] = useState<OpenedCard | null>(null);
  const [attempt, setAttempt] = useState<AbortController | null>(null);
  const [notice, setNotice] = useState<"invalid" | "unavailable" | "rateLimited" | "closed" | "declined" | null>(null);
  const inFlight = useRef<AbortController | null>(null);
  const consoleLocale = useLocale();
  const locale = isLocale(consoleLocale) ? consoleLocale : "am";
  const formatDate = useSupportDate();

  const snapshot = useQuery<ProviderSnapshot>({
    queryKey: ["provider-referral", opened?.referralId, opened?.viewId],
    enabled: Boolean(opened),
    retry: false,
    gcTime: 0,
    refetchInterval: (query) => query.state.status === "error" ? false : 5_000,
    queryFn: async ({ signal }): Promise<ProviderSnapshot> => {
      if (!opened) throw new Error("No card open");
      const response = await post("/api/referrals/provider",
        { action: "poll", referralId: opened.referralId, code: opened.code }, signal);
      if (!response.ok) throw new Error("Card unavailable");
      return providerSnapshotSchema.parse(await response.json());
    },
  });

  useEffect(() => {
    const clear = () => {
      inFlight.current?.abort();
      setOpened(null);
      setAttempt(null);
      setInput("");
    };
    window.addEventListener("pagehide", clear);
    return () => {
      window.removeEventListener("pagehide", clear);
      inFlight.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!opened) return;
    const timer = setTimeout(() => {
      setOpened(null);
      setNotice("closed");
    }, Math.max(0, Date.parse(opened.expiresAt) - Date.now()));
    return () => clearTimeout(timer);
  }, [opened]);

  async function openCard(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    const code = normalizeCode(input);
    if (!LookupReferralRequestSchema.safeParse({ code }).success) {
      setNotice("invalid");
      return;
    }
    const controller = new AbortController();
    inFlight.current = controller;
    setAttempt(controller);
    setNotice(null);
    setOpened(null);
    setInput("");
    try {
      const response = await post("/api/referrals/lookup", { code }, controller.signal);
      if (!response.ok) {
        if (!controller.signal.aborted) {
          setNotice(response.status === 429 ? "rateLimited" : response.status === 404 ? "closed" : "unavailable");
        }
        return;
      }
      const { ciphertext, iv, salt, ...metadata } = LookupReferralResponseSchema.parse(await response.json());
      const card = await decryptCard({ ciphertext, iv, salt }, code);
      if (controller.signal.aborted) return;
      if (!card || card.serviceId !== metadata.serviceId) {
        setNotice("invalid");
        return;
      }
      if (Date.parse(metadata.expiresAt) <= Date.now()) {
        setNotice("closed");
        return;
      }
      setOpened({ ...metadata, code, card, viewId: crypto.randomUUID() });
    } catch {
      if (!controller.signal.aborted) setNotice("unavailable");
    } finally {
      inFlight.current = null;
      setAttempt(null);
    }
  }

  async function act(action: Omit<Extract<ProviderAction, { action: "accept" | "message" }>, "referralId" | "code">
    | { action: "status"; status: Decision }) {
    if (!opened || snapshot.isError) return false;
    try {
      const response = await post("/api/referrals/provider", { ...action, referralId: opened.referralId, code: opened.code });
      if (response.ok && action.action === "status" && action.status === "declined") {
        setOpened(null);
        setNotice("declined");
      } else {
        await snapshot.refetch();
      }
      return response.ok;
    } catch {
      await snapshot.refetch();
      return false;
    }
  }

  const visible = opened && !snapshot.isError && !snapshot.isPaused ? opened : null;
  const status = snapshot.data?.status ?? visible?.status;
  const service = visible && services.find((item) => item.id === visible.serviceId);

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(21rem,0.65fr)] lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.75fr)]">
      <div className="grid gap-3">
        <Card className="rounded-tile">
          <form onSubmit={openCard} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
            <StaffField label={t("code")} value={input} onChange={(event) => setInput(event.target.value)}
              autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={32} required />
            <Button type="submit" disabled={Boolean(attempt) || !input.trim()} className="min-h-11 sm:w-auto">
              {t(attempt ? "opening" : "open")}
            </Button>
          </form>
          <p className="mt-3 text-sm text-muted">{t("logged")}</p>
          {(notice || snapshot.isError || snapshot.isPaused) && <div className="mt-3">
            <FormError>{t(notice ?? "closed")}</FormError>
          </div>}
        </Card>
        {visible && status && (
          <>
            <Card className="rounded-tile border-2 border-accent">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold">{visible.card.handle}</p>
                  {service && <p className="text-sm text-muted">{service.name[locale]}</p>}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusPill status={status} />
                  {(status === "meeting_booked" || visible.referralId === "seed-demo-referral") && <SimulatedBadge />}
                  <button type="button" onClick={() => setOpened(null)} className="min-h-11 rounded-full bg-sunken px-4 text-sm font-semibold text-accent-ink">{t("close")}</button>
                </div>
              </div>
            </Card>
            {snapshot.data?.messages.length ? <Messages messages={snapshot.data.messages} /> : null}
          </>
        )}
      </div>
      {visible && status ? (
        <ReferralDetails key={visible.viewId} card={visible.card} status={status}
          date={formatDate(visible.expiresAt)} act={act} verifying={!snapshot.data} />
      ) : (
        <Card>
          <Eyebrow tone="purple">{t("card")}</Eyebrow>
          <p className="mt-2 text-sm text-muted">{t("onlyShared")}</p>
        </Card>
      )}
    </div>
  );
}

function StatusPill({ status }: { status: ReferralStatus }) {
  const t = useTranslations("staff.provider");
  const styles: Partial<Record<ReferralStatus, string>> = {
    sent: "bg-accent-soft text-accent-ink",
    accepted: "bg-green-soft text-green",
    meeting_booked: "bg-purple-soft text-purple",
    completed: "bg-green-soft text-green",
  };
  return <span className={cn("rounded-full px-3 py-1.5 text-xs font-semibold uppercase tracking-wide",
    styles[status] ?? "bg-sunken text-muted")}>{t(`status.${status}`)}</span>;
}

function Messages({ messages }: { messages: ReferralMessage[] }) {
  const t = useTranslations("staff.provider");
  return (
    <Card className="rounded-tile">
      <Eyebrow tone="muted">{t("messages")}</Eyebrow>
      <ul className="mt-2 grid max-h-80 gap-2 overflow-y-auto" aria-live="polite">
        {messages.map((message) => (
          <li key={message.id} className={cn("max-w-[90%] rounded-tile px-3 py-2 wrap-anywhere whitespace-pre-wrap text-sm",
            message.sender === "provider" ? "justify-self-end bg-accent-soft" : "bg-sunken")}>
            <span className="sr-only">{t(message.sender === "provider" ? "fromProvider" : "fromSurvivor")}: </span>
            {message.body}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function ReferralDetails({ card, status, date, verifying, act }: {
  card: ReferralCard;
  status: ReferralStatus;
  date: string;
  verifying: boolean;
  act: (action: { action: "accept" | "message"; body: string } | { action: "status"; status: Decision }) => Promise<boolean>;
}) {
  const t = useTranslations("staff.provider");
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const canWrite = status === "accepted" || status === "meeting_booked";
  const locked = busy || verifying;

  async function decide(next: Decision) {
    setBusy(true);
    setFailed(!(await act({ action: "status", status: next })));
    setBusy(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.trim() || locked) return;
    setBusy(true);
    const ok = await act({ action: status === "sent" ? "accept" : "message", body: draft.trim() });
    if (ok) setDraft("");
    setFailed(!ok);
    setBusy(false);
  }

  return (
    <Card className="rounded-[28px] md:p-6">
      <Eyebrow tone="purple">{t("card")}</Eyebrow>
      <h2 className="mt-2 font-serif text-3xl">{card.handle}</h2>
      {card.summary && <div className="my-4 rounded-tile bg-hero p-4">
        <Eyebrow tone="muted">{t("summary")}</Eyebrow>
        <p className="mt-2 wrap-anywhere whitespace-pre-wrap text-sm leading-relaxed">{card.summary}</p>
      </div>}
      {card.children && <Row label={t("children")} value={card.children} muted className="[&>div:last-child]:max-w-[60%] [&>div:last-child]:wrap-anywhere" />}
      {card.area && <Row label={t("area")} value={card.area} muted />}
      {card.phone && <Row label={t("phone")} value={card.phone} muted />}
      <Row label={t("expires")} value={date} muted />

      {(canWrite || status === "sent") && <form className="mt-4 grid gap-2" onSubmit={submit}>
        <label className="grid gap-1.5 text-sm font-medium">
          {t("write")}
          <textarea className={staffFieldClass} rows={3} value={draft} maxLength={2000}
            onChange={(event) => setDraft(event.target.value)} required />
        </label>
        <Button type="submit" disabled={locked || !draft.trim()}>{t(status === "sent" ? "accept" : "send")}</Button>
      </form>}
      {status === "accepted" && (
        <button type="button" disabled={locked} onClick={() => decide("meeting_booked")}
          className="mt-3 flex min-h-12 w-full flex-wrap items-center justify-center gap-2 rounded-full bg-sunken px-4 text-sm font-semibold text-accent-ink disabled:opacity-50">
          {t("book")} <SimulatedBadge />
        </button>
      )}
      {canWrite && <Button variant="outline" disabled={locked} onClick={() => decide("completed")} className="mt-3">{t("complete")}</Button>}
      {(canWrite || status === "sent") && <button type="button" disabled={locked} onClick={() => decide("declined")}
        className="mt-2 min-h-11 w-full text-sm font-semibold text-muted disabled:opacity-50">{t("decline")}</button>}
      {failed && <FormError>{t("saveFailed")}</FormError>}
    </Card>
  );
}
