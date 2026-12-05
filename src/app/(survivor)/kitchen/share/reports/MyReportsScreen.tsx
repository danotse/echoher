"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useState, type FormEvent } from "react";
import { FailsafeScreen, SimulatedBadge } from "@/components/safety";
import { BackLink, Card, Eyebrow, ScreenColumn } from "@/components/ui";
import type { MyReport, ReferralStatus } from "@/lib/contracts";
import { gregorianDayIn, toEthiopian } from "@/lib/ethiopian-date";
import { reportAction, useMyReports } from "@/lib/report/client";
import { cn } from "@/lib/utils";

// "My reports": each report's timeline (sent → delivered → opened by … → accepted/declined →
// messages → completed), a reply box, and withdraw. In-app only: no notifications, no SMS.
// TODO(design): no frame; built from the Referral.dc.html card style.

const STATUS_TONE: Partial<Record<ReferralStatus, string>> = {
  sent: "bg-accent-soft text-accent-ink",
  accepted: "bg-green-soft text-green",
  in_progress: "bg-purple-soft text-purple",
  meeting_booked: "bg-purple-soft text-purple",
  completed: "bg-green-soft text-green",
};

export function MyReportsScreen() {
  const t = useTranslations("report.mine");
  const common = useTranslations("common");
  const { query, reports, isChanged, markSeen } = useMyReports();
  const [crisis, setCrisis] = useState(false);

  if (crisis) return <FailsafeScreen reason="keyword" onBack={() => setCrisis(false)} onPerson={() => setCrisis(false)} />;

  return (
    <ScreenColumn className="lg:grid lg:max-w-[1040px] lg:grid-cols-2 lg:content-start lg:items-start">
      <Card tone="hero" className="pb-8 lg:col-span-2">
        <BackLink href="/kitchen" label={common("back")} />
        <Eyebrow className="mt-8">{t("eyebrow")}</Eyebrow>
        <h1 className="mt-3 font-serif text-[32px] leading-[1.1] text-fg">{t("heading")}</h1>
        <p className="mt-4 text-base text-muted">{t("note")}</p>
      </Card>

      {query.isError ? <p className="px-1 text-[15px] text-muted lg:col-span-2">{t("offline")}</p> : null}
      {query.isSuccess && reports.length === 0 ? (
        <Card className="lg:col-span-2">
          <p className="text-base text-fg">{t("empty")}</p>
          <Link href="/kitchen/share/report" className="mt-3 inline-block text-base font-semibold text-accent-ink">{t("newReport")}</Link>
        </Card>
      ) : null}

      {reports.map((r) => (
        <ReportCard key={r.reportId} report={r} changed={isChanged(r)} onSeen={() => void markSeen(r)} onCrisis={() => setCrisis(true)} refetch={() => void query.refetch()} />
      ))}
    </ScreenColumn>
  );
}

function ReportCard({ report, changed, onSeen, onCrisis, refetch }: {
  report: MyReport;
  changed: boolean;
  onSeen: () => void;
  onCrisis: () => void;
  refetch: () => void;
}) {
  const t = useTranslations("report");
  const common = useTranslations("common");
  const [confirming, setConfirming] = useState(false);
  const [draft, setDraft] = useState("");
  const [failed, setFailed] = useState(false);
  const months = common.raw("calendar.months") as string[];
  const when = (iso: string) => {
    const d = new Date(iso);
    const e = toEthiopian(gregorianDayIn(d));
    const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Addis_Ababa" }).format(d);
    return `${months[e.month - 1]} ${e.day}, ${e.year} · ${time}`;
  };

  // Looking at it clears the "New" badge (the mark is saved on her phone only).
  useEffect(() => {
    if (changed) onSeen();
  }, [changed, onSeen]);

  const canWrite = ["accepted", "in_progress", "meeting_booked"].includes(report.status);
  const canWithdraw = !["withdrawn", "completed"].includes(report.status);

  async function send(event: FormEvent) {
    event.preventDefault();
    const body = draft.trim();
    if (!body) return;
    const res = await reportAction({ action: "message", reportId: report.reportId, body });
    if (!res.ok) return setFailed(true);
    setFailed(false);
    setDraft("");
    if (res.crisis) onCrisis();
    refetch();
  }

  return (
    <Card glow={changed ? "accent" : undefined}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="flex items-center gap-2 font-serif text-xl text-fg">
            {report.organization.name} {report.organization.isDemo ? <SimulatedBadge /> : null}
          </p>
          <p className="text-[13px] text-muted">{t(`orgTypes.${report.organization.type}`)}</p>
        </div>
        <div className="flex items-center gap-2">
          {changed ? <span className="rounded-full bg-accent px-2.5 py-1 text-xs font-semibold uppercase text-on-accent">{t("mine.changed")}</span> : null}
          <span className={cn("rounded-full px-3 py-1.5 text-xs font-semibold uppercase tracking-wide", STATUS_TONE[report.status] ?? "bg-sunken text-muted")}>
            {t(`status.${report.status}`)}
          </span>
        </div>
      </div>

      {report.status === "proposed" && (
        <Link href={{ pathname: "/kitchen/share/report", query: { proposalId: report.reportId, organizationId: report.organization.id } }}
          className="mt-3 inline-flex min-h-11 items-center text-base font-semibold text-accent-ink">
          {t("mine.reviewProposal")}
        </Link>
      )}

      <ol className="mt-4 grid gap-3 border-t border-line pt-4">
        {report.events.map((e) => (
          <li key={e.id} className="flex gap-3">
            <span aria-hidden className={cn("mt-1.5 size-2.5 shrink-0 rounded-full", e.status === "declined" || e.status === "withdrawn" ? "bg-border-soft" : "bg-accent")} />
            <div>
              <p className="text-base text-fg">
                {t(`events.${e.status}`, { org: e.organizationName ?? report.organization.name })}
                {e.status === "meeting_booked" ? <>&nbsp;<SimulatedBadge /></> : null}
              </p>
              <p className="text-[13px] text-muted">{when(e.at)}</p>
              {e.reason ? <p className="text-[15px] text-muted">{t(`reasons.${e.reason}`)}</p> : null}
              {e.suggestedOrganization ? (
                <Link href="/kitchen/share/report" className="text-[15px] font-semibold text-accent-ink">
                  {t("suggested", { org: e.suggestedOrganization.name })}
                </Link>
              ) : null}
            </div>
          </li>
        ))}
      </ol>

      {report.messages.length > 0 || canWrite ? (
        <div className="mt-4 border-t border-line pt-4">
          <Eyebrow tone="purple">{t("mine.messages")}</Eyebrow>
          <ul className="mt-2 flex flex-col gap-2" aria-live="polite">
            {report.messages.map((m) => (
              <li key={m.id} className={cn("max-w-[88%] whitespace-pre-wrap px-4 py-3 text-base text-fg", m.sender === "survivor" ? "self-end rounded-[22px] rounded-br-md bg-accent-soft" : "self-start rounded-[22px] rounded-bl-md bg-sunken")}>
                {m.body}
              </li>
            ))}
          </ul>
          {canWrite ? (
            <form onSubmit={send} className="mt-3 flex items-center gap-2 rounded-full bg-sunken p-1.5 pl-4">
              <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={t("mine.write")} aria-label={t("mine.write")} maxLength={1000} className="min-w-0 flex-1 bg-transparent text-base text-fg placeholder:text-muted focus:outline-none" />
              <button type="submit" disabled={!draft.trim()} className="h-10 shrink-0 rounded-full bg-accent-gradient px-4 text-base font-semibold text-on-accent disabled:opacity-60">{t("mine.send")}</button>
            </form>
          ) : null}
          {failed ? <p role="alert" className="mt-2 text-[15px] text-accent-ink">{t("mine.sendFailed")}</p> : null}
        </div>
      ) : null}

      {canWithdraw ? (
        confirming ? (
          <div role="alertdialog" aria-label={t("mine.withdraw")} className="mt-4 border-t border-line pt-4">
            <p className="text-base text-fg">{t("mine.confirmWithdraw")}</p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={async () => {
                  const res = await reportAction({ action: "withdraw", reportId: report.reportId });
                  setConfirming(false);
                  if (res.ok) refetch();
                }}
                className="min-h-11 rounded-full bg-accent-gradient px-4 text-base font-semibold text-on-accent"
              >
                {t("mine.yesWithdraw")}
              </button>
              <button type="button" onClick={() => setConfirming(false)} className="min-h-11 px-3 text-base text-muted">{common("cancel")}</button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className="mt-4 min-h-11 text-base font-semibold text-muted">{t("mine.withdraw")}</button>
        )
      ) : null}
    </Card>
  );
}
