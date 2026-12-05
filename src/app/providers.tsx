"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { registerSensitiveState } from "@/components/safety/quick-exit";
import { SpaceProvider } from "@/lib/crypto";
import { useLearningOffline } from "@/lib/offline/useLearningOffline";

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  // Quick exit drops every cached chat, referral and story from memory.
  useEffect(() => registerSensitiveState(() => queryClient.clear()), [queryClient]);
  // Install the offline worker on the first visit, wherever she lands (CLAUDE.md §11).
  useLearningOffline();
  return (
    <QueryClientProvider client={queryClient}>
      <SpaceProvider>{children}</SpaceProvider>
    </QueryClientProvider>
  );
}
