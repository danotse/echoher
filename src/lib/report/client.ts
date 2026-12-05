"use client";

import { useQuery } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import { MyReportsResponseSchema, type MyReport, type MyReportAction } from "@/lib/contracts";
import { useSealedMap } from "@/lib/crypto/useSealedMap";

// Her side of Secure Report tracking. The "seen" marks live only on her phone (encrypted).

export const REPORTS_POLL_MS = 5000;

export function useMyReports(poll = true) {
  const locale = useLocale();
  const seen = useSealedMap("rseen");
  const query = useQuery({
    queryKey: ["my-reports", locale],
    queryFn: async (): Promise<MyReport[]> => {
      const res = await fetch(`/api/reports/mine?locale=${locale}`, { cache: "no-store", credentials: "same-origin" });
      if (res.status === 401) return [];
      if (!res.ok) throw new Error(`reports ${res.status}`);
      return MyReportsResponseSchema.parse(await res.json()).reports;
    },
    refetchInterval: poll ? REPORTS_POLL_MS : false,
    gcTime: 0,
  });
  const reports = query.data ?? [];
  const isChanged = (r: MyReport) => seen.ready && r.changeMark !== "0:0" && seen.values[r.reportId] !== r.changeMark;
  return {
    query,
    reports,
    isChanged,
    anyChanged: reports.some(isChanged),
    markSeen: (r: MyReport) => (seen.values[r.reportId] === r.changeMark ? undefined : seen.set(r.reportId, r.changeMark)),
  };
}

export async function reportAction(action: MyReportAction): Promise<{ ok: boolean; crisis?: boolean }> {
  try {
    const res = await fetch("/api/reports/mine", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(action),
    });
    const json = (await res.json().catch(() => ({}))) as { crisis?: boolean };
    return { ok: res.ok, crisis: json.crisis };
  } catch {
    return { ok: false };
  }
}
