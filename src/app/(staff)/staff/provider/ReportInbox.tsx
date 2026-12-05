"use client";

import { useQuery } from "@tanstack/react-query";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent, type ReactNode } from "react";
import { SimulatedBadge } from "@/components/safety";
import { Button, Card, Eyebrow, Row } from "@/components/ui";
import {
  DeclineReasonSchema,
  InboxItemSchema,
  OpenedReportSchema,
  OrganizationSummarySchema,
  type DeclineReason,
  type InboxAction,
  type InboxItem,
  type OpenedReport,
  type OrganizationSummary,
  type ReferralStatus,
  type TimelineEvent,
} from "@/lib/contracts";
import { cn } from "@/lib/utils";
import { FormError, staffFieldClass } from "../_ui/fields";

// Partner console inbox (Provider.dc.html desktop style): only this organization's items.
const POLL_MS = 5000;

type Inbox = { organization: OrganizationSummary; items: InboxItem[]; others: OrganizationSummary[] };

async function fetchInbox(locale: string): Promise<Inbox | "no_org"> {
  const res = await fetch(`/api/reports/inbox?locale=${locale}`, { cache: "no-store" });
  if (res.status === 403) return "no_org";
  if (!res.ok) throw new Error(`inbox ${res.status}`);
  const json = (await res.json()) as { organization: unknown; items: unknown[]; others: unknown[] };
  return {
    organization: OrganizationSummarySchema.parse(json.organization),
    items: json.items.map((i) => InboxItemSchema.parse(i)),
    others: json.others.map((o) => OrganizationSummarySchema.parse(o)),
  };
}

async function act(action: InboxAction, locale: string): Promise<Response> {
  return fetch(`/api/reports/inbox?locale=${locale}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(action),
  });
}

export function ReportInbox() {
  const t = useTranslations("staff.inbox");
  const locale = useLocale();
  const format = useFormatter();
  const [opened, setOpened] = useState<OpenedReport | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const inbox = useQuery({
    queryKey: ["report-inbox", locale],
    queryFn: () => fetchInbox(locale),
    refetchInterval: POLL_MS,
    gcTime: 0,
  });

  if (inbox.data === "no_org") {
    return <Card className="rounded-tile"><p className="text-muted">{t("noOrganization")}</p></Card>;
  }
  const data = inbox.data;

  async function open(id: string) {
    setOpening(id);
    setFailed(false);
    const res = await act({ action: "open", id }, locale);
    setOpening(null);
    const parsed = OpenedReportSchema.safeParse(await res.json().catch(() => null));
    if (!res.ok || !parsed.success) return setFailed(true);
    setOpened(parsed.data);
    void inbox.refetch();
  }

  return (
    <section aria-labelledby="inbox-title" className="grid gap-3">
      <div className="px-1">
        <Eyebrow tone="muted">{data ? t("eyebrow", { org: data.organization.name }) : t("title")}</Eyebrow>
        <h2 id="inbox-title" className="mt-1 font-serif text-3xl leading-tight">{t("title")}</h2>
      </div>
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(24rem,0.75fr)] lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.75fr)]">
        <div className="grid gap-2.5">
          {data && data.items.length === 0 ? <Card className="rounded-tile"><p className="text-muted">{t("empty")}</p></Card> : null}
          {data?.items.map((item) => (
            <Card key={item.id} as="div" className={cn("rounded-tile py-4", opened?.id === item.id && "border-2 border-accent", item.overdue && "border-2 border-accent-ink")}>
              <div className="flex flex-wrap items-center gap-3">
                <Pill tone={item.kind === "report" ? "accent" : "purple"}>{t(`kind.${item.kind}`)}</Pill>
                <StatusPill status={item.status} />
                {item.overdue ? <Pill tone="danger">{t("overdue")}</Pill> : !item.opened ? <Pill tone="green">{t("new")}</Pill> : null}
                <p className="min-w-0 flex-1 text-sm text-muted">
                  {t("received", { date: format.dateTime(new Date(item.createdAt), { dateStyle: "medium", timeStyle: "short" }) })}
                </p>
                <button
                  type="button"
                  disabled={opening === item.id}
                  onClick={() => void open(item.id)}
                  className="min-h-11 rounded-full bg-sunken px-5 text-sm font-semibold text-accent-ink disabled:opacity-50"
                >
                  {opening === item.id ? t("opening") : t("open")}
                </button>
              </div>
            </Card>
          ))}
          <p className="px-1 text-sm text-muted">{t("logged")}</p>
          {failed ? <FormError>{t("failed")}</FormError> : null}
        </div>
        {opened && data ? (
          <OpenedPanel
            key={opened.id}
            report={opened}
            others={data.others}
            onChanged={(status) => {
              setOpened((o) => (o ? { ...o, status } : o));
              void inbox.refetch();
            }}
            onClose={() => setOpened(null)}
          />
        ) : null}
      </div>
    </section>
  );
}

function Pill({ tone, children }: { tone: "accent" | "purple" | "green" | "danger" | "muted"; children: ReactNode }) {
  const styles = {
    accent: "bg-accent-soft text-accent-ink",
    purple: "bg-purple-soft text-purple",
    green: "bg-green-soft text-green",
    danger: "bg-accent text-on-accent",
    muted: "bg-sunken text-muted",
  } as const;
  return <span className={cn("rounded-full px-3 py-1.5 text-xs font-semibold uppercase tracking-wide", styles[tone])}>{children}</span>;
}

function StatusPill({ status }: { status: ReferralStatus }) {
  const t = useTranslations("staff.provider");
  const tone = status === "accepted" || status === "completed" ? "green" : status === "sent" ? "accent" : status === "meeting_booked" || status === "in_progress" ? "purple" : "muted";
  return <Pill tone={tone}>{t(`status.${status}`)}</Pill>;
}

function OpenedPanel({
  report,
  others,
  onChanged,
  onClose,
}: {
  report: OpenedReport;
  others: OrganizationSummary[];
  onChanged: (status: ReferralStatus) => void;
  onClose: () => void;
}) {
  const t = useTranslations("staff.inbox");
  const r = useTranslations("report");
  const locale = useLocale();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState<DeclineReason>("not_our_service");
  const [suggest, setSuggest] = useState<string>("");
  const [messages, setMessages] = useState(report.messages);
  const [draft, setDraft] = useState("");
  const p = report.payload;

  async function run(action: InboxAction) {
    setBusy(true);
    setFailed(false);
    const res = await act(action, locale);
    setBusy(false);
    if (!res.ok) return setFailed(true);
    const json = (await res.json()) as { status?: ReferralStatus };
    if (json.status) onChanged(json.status);
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    const body = draft.trim();
    if (!body) return;
    setBusy(true);
    const res = await act({ action: "message", id: report.id, body }, locale);
    setBusy(false);
    if (!res.ok) return setFailed(true);
    setMessages((m) => [...m, { id: Date.now(), sender: "provider", body, createdAt: new Date().toISOString() }]);
    setDraft("");
  }

  const canWrite = ["accepted", "in_progress", "meeting_booked"].includes(report.status);
  const closed = ["declined", "completed", "withdrawn"].includes(report.status);

  return (
    <div className="grid gap-3">
      <Card className="rounded-tile md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Pill tone={report.kind === "report" ? "accent" : "purple"}>{t(`kind.${report.kind}`)}</Pill>
            <StatusPill status={report.status} />
          </div>
          <button type="button" onClick={onClose} className="min-h-11 rounded-full bg-sunken px-4 text-sm font-semibold text-accent-ink">{t("close")}</button>
        </div>

        <Eyebrow tone="purple" className="mt-5">{t("answers")}</Eyebrow>
        {p ? (
          <div className="mt-1">
            <Row muted label={r("fields.wants")} value={p.wants.map((w) => r(`wants.${w}`)).join(", ")} />
            {p.abuseTypes ? <Row muted label={r("fields.abuseTypes")} value={p.abuseTypes.map((a) => r(`abuseTypes.${a}`)).join(", ") || "—"} /> : null}
            {p.when ? <Row muted label={r("fields.when")} value={r(`when.${p.when}`)} /> : null}
            {p.who ? <Row muted label={r("fields.who")} value={r(`who.${p.who}`)} /> : null}
            {p.region ? <Row muted label={r("fields.region")} value={r(`regions.${p.region}`)} /> : null}
            {p.dangerNow !== undefined ? <Row muted label={r("fields.dangerNow")} value={p.dangerNow ? r("yes") : r("no")} /> : null}
            {p.hasEvidence !== undefined ? <Row muted label={r("fields.hasEvidence")} value={p.hasEvidence ? r("yes") : r("no")} /> : null}
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted">{t("referralNoContent")}</p>
        )}

        {!closed ? (
          <div className="mt-5 grid gap-2">
            {report.status === "sent" ? <Button disabled={busy} onClick={() => void run({ action: "accept", id: report.id })}>{t("accept")}</Button> : null}
            {["accepted", "meeting_booked"].includes(report.status) ? (
              <Button variant="outline" disabled={busy} onClick={() => void run({ action: "in_progress", id: report.id })}>{t("inProgress")}</Button>
            ) : null}
            {["accepted", "in_progress"].includes(report.status) ? (
              <Button variant="outline" disabled={busy} onClick={() => void run({ action: "book", id: report.id })}>
                {t("book")}&nbsp;<SimulatedBadge />
              </Button>
            ) : null}
            {canWrite ? <Button variant="outline" disabled={busy} onClick={() => void run({ action: "complete", id: report.id })}>{t("complete")}</Button> : null}
            {!declining ? (
              <button type="button" onClick={() => setDeclining(true)} className="min-h-11 text-sm font-semibold text-muted">{t("decline")}</button>
            ) : (
              <div className="grid gap-2 rounded-tile bg-sunken p-3">
                <label className="text-sm font-medium">
                  {t("reason")}
                  <select value={reason} onChange={(e) => setReason(DeclineReasonSchema.parse(e.target.value))} className={cn(staffFieldClass, "mt-1")}>
                    {DeclineReasonSchema.options.map((o) => <option key={o} value={o}>{r(`reasons.${o}`)}</option>)}
                  </select>
                </label>
                <label className="text-sm font-medium">
                  {t("suggest")}
                  <select value={suggest} onChange={(e) => setSuggest(e.target.value)} className={cn(staffFieldClass, "mt-1")}>
                    <option value="">{t("noSuggestion")}</option>
                    {others.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                  </select>
                </label>
                <Button disabled={busy} onClick={() => void run({ action: "decline", id: report.id, reason, suggestedOrganizationId: suggest || null })}>
                  {t("confirmDecline")}
                </Button>
              </div>
            )}
          </div>
        ) : null}
        {failed ? <div className="mt-3"><FormError>{t("failed")}</FormError></div> : null}
      </Card>

      <Card className="rounded-tile">
        <Eyebrow tone="muted">{t("timeline")}</Eyebrow>
        <Timeline events={report.events} />
      </Card>

      <Card className="rounded-tile">
        <Eyebrow tone="muted">{t("messages")}</Eyebrow>
        <ul className="mt-2 grid max-h-80 gap-2 overflow-y-auto" aria-live="polite">
          {messages.map((m) => (
            <li key={m.id} className={cn("max-w-[90%] rounded-tile px-3 py-2 wrap-anywhere whitespace-pre-wrap text-sm", m.sender === "provider" ? "justify-self-end bg-accent-soft" : "bg-sunken")}>
              <span className="sr-only">{t(m.sender === "provider" ? "fromProvider" : "fromSurvivor")}: </span>
              {m.body}
            </li>
          ))}
        </ul>
        {canWrite ? (
          <form onSubmit={send} className="mt-3 flex gap-2">
            <input value={draft} onChange={(e) => setDraft(e.target.value)} aria-label={t("write")} placeholder={t("write")} maxLength={1000} className={staffFieldClass} />
            <Button type="submit" disabled={busy || !draft.trim()} className="w-auto px-5">{t("send")}</Button>
          </form>
        ) : null}
      </Card>
    </div>
  );
}

export function Timeline({ events }: { events: TimelineEvent[] }) {
  const r = useTranslations("report");
  const format = useFormatter();
  return (
    <ol className="mt-3 grid gap-3">
      {events.map((e) => (
        <li key={e.id} className="flex gap-3">
          <span aria-hidden className={cn("mt-1.5 size-2.5 shrink-0 rounded-full", e.status === "declined" || e.status === "withdrawn" ? "bg-border-soft" : "bg-accent")} />
          <div>
            <p className="text-sm font-medium text-fg">{r(`events.${e.status}`, { org: e.organizationName ?? "" })}</p>
            <p className="text-xs text-muted">{format.dateTime(new Date(e.at), { dateStyle: "medium", timeStyle: "short" })}</p>
            {e.reason ? <p className="text-xs text-muted">{r(`reasons.${e.reason}`)}</p> : null}
            {e.suggestedOrganization ? <p className="text-xs text-muted">{r("suggested", { org: e.suggestedOrganization.name })}</p> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
