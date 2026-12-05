"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { JourneyId } from "@/content/schema";
import { useSpace } from "@/lib/crypto";
import { referralSnapshotSchema } from "@/lib/referral-summary";
import { usePrivateValue } from "./learning";

export function useReferralStatus(journey: JourneyId) {
  const { settings, status } = useSpace();
  const { value, write } = usePrivateValue("c", referralSnapshotSchema);
  const handle = settings?.handle;
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 5_000);
    return () => window.clearInterval(timer);
  }, []);
  const query = useQuery({
    queryKey: ["r", handle],
    enabled: status === "open" && Boolean(handle),
    gcTime: 0,
    retry: false,
    refetchInterval: 5_000,
    queryFn: async ({ signal }) => {
      const response = await fetch("/api/referrals/status", { cache: "no-store", signal });
      if (!response.ok) throw new Error("Referral status unavailable");
      const snapshot = referralSnapshotSchema.parse(await response.json());
      if (snapshot.handle !== handle) throw new Error("Referral status belongs to a different space");
      if (!signal.aborted) await write(snapshot).catch(() => {});
      return snapshot;
    },
  });
  const snapshot = query.data ?? value;
  const matching = handle && snapshot?.handle === handle ? snapshot : undefined;
  const entry = matching?.journeys[journey];
  return {
    referralId: entry?.referralId,
    status: entry && Date.parse(entry.expiresAt) > now ? entry.status : undefined,
    checkedAt: matching?.checkedAt,
    stale: query.isError || query.isPaused || (!query.data && Boolean(matching)),
  };
}
