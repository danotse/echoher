"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { z } from "zod";
import { Card, Eyebrow } from "@/components/ui";
import {
  counselorQueueSchema, counselorThreadSchema, reportPreviewSchema,
  type CounselorAction, type QueueItem,
} from "@/lib/counselor/contracts";
import { cn } from "@/lib/utils";
import { rowButton } from "./styles";
import { CasePanel } from "./CasePanel";

const route = "/api/staff/counselor";
const openSchema = z.object({ openId: z.string() });

async function request(url: string, init: RequestInit = {}) {
  const response = await fetch(url, { cache: "no-store", ...init });
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}

export function postAction(locale: string, action: CounselorAction) {
  return request(`${route}?locale=${locale}`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(action),
  });
}

const tone = {
  urgent: "bg-accent-soft text-accent-ink",
  support: "bg-purple-soft text-purple",
  info: "bg-slate-soft text-slate",
};
const minutes = (date: string, now: number) => Math.max(0, Math.floor((now - Date.parse(date)) / 60_000));
const ranks = ["urgent", "support", "info"] as const;

export function CounselorConsole() {
  const t = useTranslations("staff.counselor.console");
  const common = useTranslations("common");
  const report = useTranslations("report");
  const locale = useLocale();
  const client = useQueryClient();
  const [tab, setTab] = useState<"queue" | "mine">("queue");
  const [opened, setOpened] = useState<{ conversationId: string; openId: string } | null>(null);
  const listKey = ["counselor-queue", locale];
  const queue = useQuery({
    queryKey: listKey,
    queryFn: async ({ signal }) => counselorQueueSchema.parse(await request(`${route}?locale=${locale}`, { signal })),
    refetchInterval: 5000,
    gcTime: 0,
  });
  const threadKey = ["counselor-thread", locale, opened?.conversationId, opened?.openId];
  const thread = useQuery({
    queryKey: threadKey,
    queryFn: async ({ signal }) => counselorThreadSchema.parse(await request(`${route}?` + new URLSearchParams({ ...opened, locale }), { signal })),
    enabled: !!opened,
    refetchInterval: 2000,
    gcTime: 0,
    retry: false,
  });
  const select = useMutation({
    mutationFn: async (item: QueueItem) => {
      const conversationId = item.conversationId;
      if (item.assignment === "waiting") await postAction(locale, { action: "claim", conversationId });
      const { openId } = openSchema.parse(await postAction(locale, { action: "open", conversationId }));
      return { conversationId, openId };
    },
    onSuccess: setOpened,
    onSettled: () => client.invalidateQueries({ queryKey: listKey }),
  });
  const action = useMutation({
    mutationFn: async (input: CounselorAction) => {
      const result = await postAction(locale, input);
      return input.action === "openReport" ? reportPreviewSchema.parse(result) : null;
    },
    onSuccess: async (_, input) => {
      if (input.action === "release" || input.action === "resolve") setOpened(null);
      else if (input.action !== "openReport") await client.invalidateQueries({ queryKey: threadKey });
      if (!["message", "note", "openReport"].includes(input.action)) await client.invalidateQueries({ queryKey: listKey });
    },
  });

  const allRows = queue.data?.rows ?? [];
  const waiting = allRows.filter((row) => row.assignment === "waiting");
  const shown = allRows.filter((row) => tab === "mine" ? row.assignment === "mine" : true);
  const now = queue.dataUpdatedAt;
  const longest = Math.max(0, ...waiting.map((row) => minutes(row.waitingSince, now)));
  const pending = select.isPending || action.isPending;

  return (
    <section className="grid gap-4">
      <div className="grid grid-cols-2 gap-2.5 xl:grid-cols-4">
        {ranks.map((risk) => (
          <Card key={risk} className="rounded-tile">
            <p className={cn("font-serif text-4xl", tone[risk].split(" ")[1])}>{waiting.filter((row) => row.riskLevel === risk).length}</p>
            <p className="text-sm text-muted">{t(`risk.${risk}`)}</p>
          </Card>
        ))}
        <Card className="rounded-tile">
          <p className="font-serif text-3xl">{t("minutes", { count: longest })}</p>
          <p className="text-sm text-muted">{t("longest")}</p>
        </Card>
      </div>
      <div className="flex flex-wrap gap-2">
        {(["queue", "mine"] as const).map((name) => (
          <button key={name} type="button" aria-pressed={tab === name} onClick={() => setTab(name)}
            className={cn(rowButton, "bg-surface", tab === name ? "ring-1 ring-accent" : "text-fg")}>
            {t(name)}
          </button>
        ))}
      </div>
      {queue.isError || select.isError || action.isError ? <p role="alert" className="text-sm text-accent-ink">{t("error")}</p> : null}
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.85fr)]">
        <div className="grid gap-2.5">
          {queue.isPending ? <p role="status">{t("loading")}</p> : null}
          {queue.isSuccess && !shown.length ? <Card>{t("empty")}</Card> : null}
          {shown.map((item) => (
            <Card key={item.conversationId} className={cn("flex flex-wrap items-center gap-3 rounded-tile",
              item.duressAlertAt && "border-2 border-accent-ink", item.conversationId === opened?.conversationId && !item.duressAlertAt && "border-2 border-accent")}>
              <span className={cn("rounded-full px-3 py-1 text-xs font-semibold", tone[item.riskLevel])}>{t(`risk.${item.riskLevel}`)}</span>
              <div className="min-w-24 flex-1">
                <p className="font-semibold">{item.handle}</p>
                {item.duressAlertAt ? <p className="text-sm font-semibold text-accent-ink">{t("duress")}</p> : null}
                <p className="text-sm text-muted">
                  {item.abuseTypes.length ? item.abuseTypes.map((type) => report(`abuseTypes.${type}`)).join(" · ") : t("noCategories")}
                </p>
              </div>
              <p className="text-sm text-muted">{item.locale ? common(`languages.${item.locale}`) : t("unknownLanguage")}</p>
              <p className="text-sm text-muted">{t("minutes", { count: minutes(item.waitingSince, now) })}</p>
              {item.assignment === "taken" ? <span className="text-sm text-muted">{t("taken")}</span> : (
                <button type="button" className={rowButton} disabled={pending} onClick={() => select.mutate(item)}>
                  {t(item.assignment === "mine" ? "open" : "claim")}
                </button>
              )}
            </Card>
          ))}
        </div>
        {opened ? (
          thread.isError ? <Card role="alert">{t("unavailable")}</Card> :
          thread.data ? (
            <CasePanel key={opened.openId} data={thread.data} organizations={queue.data?.organizations ?? []}
              pending={pending} run={action.mutateAsync} close={() => setOpened(null)} />
          ) : <Card role="status">{t("loading")}</Card>
        ) : (
          <Card><Eyebrow>{t("selected")}</Eyebrow><p className="mt-2 text-sm text-muted">{t("choose")}</p></Card>
        )}
      </div>
    </section>
  );
}
