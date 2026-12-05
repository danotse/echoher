"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import type { z } from "zod";
import { SimulatedBadge } from "@/components/safety";
import { Button, Card, Eyebrow } from "@/components/ui";
import type { OrganizationSummary } from "@/lib/contracts";
import type { CounselorAction, counselorThreadSchema, reportPreviewSchema } from "@/lib/counselor/contracts";
import { cn } from "@/lib/utils";
import { rowButton } from "./styles";

type Preview = z.infer<typeof reportPreviewSchema>;
const field = "w-full rounded-tile border border-border bg-hero p-3 text-sm leading-relaxed text-fg";

export function CasePanel({ data, organizations, pending, run, close }: {
  data: z.infer<typeof counselorThreadSchema>;
  organizations: OrganizationSummary[];
  pending: boolean;
  run: (input: CounselorAction) => Promise<Preview | null>;
  close: () => void;
}) {
  const t = useTranslations("staff.counselor.console");
  const reports = useTranslations("report");
  const common = useTranslations("common");
  const { conversation: convo, messages, notes } = data;
  const conversationId = convo.conversationId;
  const [reply, setReply] = useState("");
  const [note, setNote] = useState("");
  const [orgId, setOrgId] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [feedback, setFeedback] = useState<"proposed" | "checkInSent" | "noteSaved" | null>(null);
  const [confirming, setConfirming] = useState(false);
  const canChat = convo.sharedAt !== null && convo.status === "with_counselor";

  return (
    <div className="grid min-w-0 gap-3">
      <Card className="grid gap-3 rounded-tile">
        <div className="flex items-start justify-between gap-2">
          <div>
            <Eyebrow>{t("selected")}</Eyebrow>
            <h2 className="mt-1 font-serif text-3xl">{convo.handle}</h2>
          </div>
          <button type="button" className={rowButton} onClick={close}>{t("closePanel")}</button>
        </div>
        <p className="text-sm">{t("danger", { risk: t(`risk.${convo.riskLevel}`) })}</p>
        <div className="rounded-tile bg-hero px-4 py-3">
          <Eyebrow tone="muted">{t("summary")}</Eyebrow>
          <p className="mt-2 whitespace-pre-wrap wrap-anywhere text-sm">{convo.summary ?? t("noSummary")}</p>
        </div>
        <div>
          <Eyebrow tone="muted">{t("shared")}</Eyebrow>
          {convo.facts.length ? (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {convo.facts.map((fact) => <li key={fact} className="rounded-full bg-sunken px-3 py-1 text-sm">{fact}</li>)}
            </ul>
          ) : <p className="mt-1 text-sm text-muted">{t("noFacts")}</p>}
          {convo.transcriptShared ? <p className="mt-2 text-sm">{t("transcript")}</p> : null}
        </div>
        {convo.duressAlertAt ? (
          <div className="rounded-tile border-2 border-accent-ink bg-accent-soft p-3">
            <p className="font-semibold text-accent-ink">{t("duress")}</p>
            <button type="button" className={cn(rowButton, "mt-2 bg-surface")} disabled={pending} onClick={() => {
              void run({ conversationId, action: "checkIn" }).then(() => setFeedback("checkInSent")).catch(() => {});
            }}>{t("checkIn")}</button>
          </div>
        ) : null}
      </Card>

      <Card className="grid gap-3 rounded-tile">
        <Eyebrow>{t("chat")}</Eyebrow>
        {canChat ? (
          <>
            <ol aria-live="polite" className="grid max-h-80 gap-2 overflow-auto">
              {messages.map((message) => (
                <li key={message.id} className={cn("rounded-tile px-3 py-2 text-sm", message.sender === "counselor" ? "bg-accent-soft" : "bg-hero")}>
                  <p className="mb-1 font-semibold">{t(`sender.${message.sender}`)}</p>
                  <p className="whitespace-pre-wrap wrap-anywhere">{message.body}</p>
                </li>
              ))}
            </ol>
            <form className="grid gap-2" onSubmit={(event) => {
              event.preventDefault();
              void run({ conversationId, action: "message", body: reply }).then(() => setReply("")).catch(() => {});
            }}>
              <textarea aria-label={t("reply")} className={field} rows={2} maxLength={4000} value={reply} onChange={(event) => setReply(event.target.value)} />
              <Button type="submit" disabled={pending || !reply.trim()}>{t("send")}</Button>
            </form>
          </>
        ) : <p className="text-sm text-muted">{t("needsConsent")}</p>}
      </Card>

      <Card className="grid gap-3 rounded-tile">
        <Eyebrow>{t("refer")}</Eyebrow>
        <p className="text-sm text-muted">{t("consentNote")}</p>
        {canChat ? (
          <form className="grid gap-2" onSubmit={(event) => {
            event.preventDefault();
            void run({ conversationId, action: "refer", organizationId: orgId }).then(() => {
              setOrgId("");
              setFeedback("proposed");
            }).catch(() => {});
          }}>
            <select aria-label={t("organization")} className={field} value={orgId} onChange={(event) => setOrgId(event.target.value)}>
              <option value="">{t("organization")}</option>
              {organizations.map((org) => (
                <option key={org.id} value={org.id}>{org.name}</option>
              ))}
            </select>
            {organizations.find((org) => org.id === orgId)?.isDemo ? <SimulatedBadge /> : null}
            <button type="submit" className={rowButton} disabled={pending || !orgId}>{t("propose")}</button>
          </form>
        ) : null}
        {data.reports.map((report) => (
          <div key={report.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2 text-sm">
            <span>{report.organization.name}</span>
            <button type="button" className={rowButton} disabled={pending} onClick={() => {
              void run({ conversationId, action: "openReport", reportId: report.id }).then(setPreview).catch(() => {});
            }}>{t("openReport")}</button>
            {preview?.id === report.id ? <div className="w-full rounded-tile bg-hero p-3">{reports(`status.${report.status}`)}</div> : null}
          </div>
        ))}
      </Card>

      <Card className="grid gap-3 rounded-tile">
        <Eyebrow>{t("handoff")}</Eyebrow>
        {notes.length ? <ul className="grid gap-1.5">{notes.map((entry) => (
          <li key={entry.id} className="rounded-tile bg-hero p-2 text-sm whitespace-pre-wrap wrap-anywhere">{entry.text}</li>
        ))}</ul> : null}
        <form className="grid gap-2" onSubmit={(event) => {
          event.preventDefault();
          void run({ conversationId, action: "note", body: note }).then(() => { setNote(""); setFeedback("noteSaved"); }).catch(() => {});
        }}>
          <label className="grid gap-1 text-sm">
            {t("noteLabel")}
            <textarea className={field} rows={2} maxLength={1000} value={note} onChange={(event) => setNote(event.target.value)} />
          </label>
          <button type="submit" className={rowButton} disabled={pending || !note.trim()}>{t("saveNote")}</button>
        </form>
        {feedback ? <p role="status" className="text-sm">{t(feedback)}</p> : null}
        <div className="flex flex-wrap gap-2">
          <button type="button" className={rowButton} disabled={pending} onClick={() => {
            void run({ conversationId, action: "release" }).catch(() => {});
          }}>{t("release")}</button>
          <button type="button" className={rowButton} disabled={pending} onClick={() => setConfirming(true)}>{t("resolve")}</button>
        </div>
        {confirming ? <div className="rounded-tile bg-hero p-3">
          <p className="text-sm">{t("confirmResolve")}</p>
          <div className="mt-2 flex gap-2">
            <button type="button" className={rowButton} disabled={pending} onClick={() => {
              void run({ conversationId, action: "resolve" }).catch(() => {});
            }}>{t("resolve")}</button>
            <button type="button" className={rowButton} onClick={() => setConfirming(false)}>{common("cancel")}</button>
          </div>
        </div> : null}
      </Card>
    </div>
  );
}
