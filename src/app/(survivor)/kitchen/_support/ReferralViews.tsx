"use client";

import { useInfiniteQuery, useQuery, type InfiniteData } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { services } from "@/content";
import { isLocale } from "@/i18n/config";
import { useSpace } from "@/lib/crypto";
import { ADDIS_TIME_ZONE } from "@/lib/ethiopian-date";
import { listMine } from "@/lib/referral/client";
import { accessPageSchema, type AccessPage } from "@/lib/referral/provider-contracts";
import { useSupportDate } from "./ui";

export function ReferralViews({ referralId }: { referralId: string }) {
  const t = useTranslations("steps.views");
  const locale = useLocale();
  const formatDate = useSupportDate();
  const [expanded, setExpanded] = useState(false);
  const query = useInfiniteQuery<AccessPage, Error, InfiniteData<AccessPage, string | null>, readonly unknown[], string | null>({
    queryKey: ["referral-views", referralId],
    initialPageParam: null,
    getNextPageParam: (page) => page.cursor,
    enabled: expanded,
    gcTime: 0,
    retry: false,
    refetchInterval: expanded ? 5_000 : false,
    queryFn: async ({ pageParam, signal }): Promise<AccessPage> => {
      const params = new URLSearchParams({ referralId });
      if (pageParam) params.set("cursor", pageParam);
      const res = await fetch(`/api/referrals/access?${params}`, { cache: "no-store", signal });
      if (!res.ok) throw new Error("Referral views unavailable");
      return accessPageSchema.parse(await res.json());
    },
  });
  const views = query.data?.pages.flatMap((page) => page.views) ?? [];
  const time = new Intl.DateTimeFormat(locale, { timeStyle: "short", timeZone: ADDIS_TIME_ZONE });

  return (
    <details onToggle={(event) => setExpanded(event.currentTarget.open)} className="rounded-tile bg-surface px-4">
      <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">{t("title")}</summary>
      <div className="pb-3 text-sm text-muted" aria-live="polite">
        {query.isError || query.isPaused ? <p>{t("unavailable")}</p>
          : query.isPending ? <p>{t("loading")}</p>
          : views.length === 0 ? <p>{t("empty")}</p>
          : (
            <ul className="divide-y divide-line">
              {views.map(({ id, provider, viewedAt }) => (
                <li key={id} className="py-2">
                  <p className="text-fg">{t("viewed", { provider })}</p>
                  <time dateTime={viewedAt}>{formatDate(viewedAt)} · {time.format(new Date(viewedAt))}</time>
                </li>
              ))}
            </ul>
          )}
        {query.hasNextPage && (
          <button type="button" onClick={() => void query.fetchNextPage()} disabled={query.isFetchingNextPage}
            className="min-h-11 text-sm font-semibold text-accent-ink">
            {t("older")}
          </button>
        )}
      </div>
    </details>
  );
}

/** Older referrals retain their view history even after sharing has ended. */
export function ReferralViewHistory({ current }: { current?: string }) {
  const t = useTranslations("steps.views");
  const appLocale = useLocale();
  const locale = isLocale(appLocale) ? appLocale : "am";
  const { settings, status } = useSpace();
  const [expanded, setExpanded] = useState(false);
  const formatDate = useSupportDate();
  const query = useQuery({
    queryKey: ["referrals", settings?.handle],
    queryFn: ({ signal }) => listMine(signal),
    enabled: expanded && status === "open",
    gcTime: 0,
    retry: false,
  });
  const referrals = query.data?.filter((item) => item.referralId !== current && item.status !== "proposed");

  return (
    <details onToggle={(event) => setExpanded(event.currentTarget.open)} className="rounded-tile bg-surface px-4">
      <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">{t("history")}</summary>
      <div className="pb-3">
        {query.isError || query.isPaused ? <p className="text-sm text-muted">{t("unavailable")}</p>
          : query.isPending ? <p className="text-sm text-muted">{t("loading")}</p>
          : !referrals?.length ? <p className="text-sm text-muted">{t("noReferrals")}</p>
          : (
            <ul className="divide-y divide-line">
              {referrals.map((item) => (
                <li key={item.referralId} className="py-2.5">
                  <p className="text-sm font-semibold">{services.find(({ id }) => id === item.serviceId)?.name[locale] ?? t("referral")}</p>
                  <p className="text-xs text-muted">{formatDate(item.createdAt)}</p>
                  <ReferralViews referralId={item.referralId} />
                </li>
              ))}
            </ul>
          )}
      </div>
    </details>
  );
}
